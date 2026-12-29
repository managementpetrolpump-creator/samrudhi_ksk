import type { HydratedDocument } from "mongoose";
import type { DailyEntryInput } from "@/features/daily-records/schemas/entry";
import { calculateClosingCash, calculateFuel } from "@/lib/calculations";
import { AppError, isDuplicateKeyError } from "@/server/errors";
import BankDeposit from "@/server/models/BankDeposit";
import DailyRecord, { type IDailyRecord } from "@/server/models/DailyRecord";
import PumpSettings from "@/server/models/PumpSettings";
import { withMongoTransaction } from "@/server/db/transaction";
import AuditLog from "@/server/models/AuditLog";

type FuelType = "MS" | "HSD";

export async function createDailyRecord(input: DailyEntryInput, supervisorId: string): Promise<HydratedDocument<IDailyRecord>> {
  try {
    return await withMongoTransaction(async session => {
      const existing = await DailyRecord.exists({ dateKey: input.dateKey }).session(session);
      if (existing) throw new AppError("A daily record already exists for this date.", 409);

      const settings = await PumpSettings.findOne({ key: "main" }).session(session);
      if (!settings) throw new AppError("Pump settings are not initialized.", 503);
      settings.dailyRecordVersion = (settings.dailyRecordVersion ?? 0) + 1;
      await settings.save({ session });
      const previous = await DailyRecord.findOne().sort({ dateKey: -1 }).session(session);
      if (previous && previous.dateKey >= input.dateKey) {
        throw new AppError("Daily records must be entered in chronological order.", 409);
      }
      const previousReadings = (dispenserNumber: 1 | 2, fuelType: FuelType) =>
        previous?.dispenserReadings?.find(reading =>
          reading.dispenserNumber === dispenserNumber && reading.fuelType === fuelType,
        ) ??
        (dispenserNumber === 1 && previous ? previous.readings[fuelType] : undefined);
      const opening = (dispenserNumber: 1 | 2, fuelType: FuelType) =>
        previousReadings(dispenserNumber, fuelType)?.closing ??
        (dispenserNumber === 1
          ? fuelType === "MS" ? settings.initialMSReading : settings.initialHSDReading
          : 0);
      const openingCash = previous?.closingCounterCashPaise != null
        ? previous.closingCounterCashPaise / 100
        : settings.initialCounterCashPaise / 100;

      if (Math.abs(openingCash - input.openingCounterCash) > 0.01) {
        throw new AppError(`Opening counter cash must match previous closing balance (${openingCash.toFixed(2)}).`, 400);
      }

      const calculated = {
        dispenser1: {} as Record<FuelType, ReturnType<typeof calculateFuel>>,
        dispenser2: {} as Record<FuelType, ReturnType<typeof calculateFuel>>,
      };
      try {
        for (const dispenserNumber of [1, 2] as const) {
          for (const fuelType of ["MS", "HSD"] as const) {
            const entry = input[`dispenser${dispenserNumber}`][fuelType];
            calculated[`dispenser${dispenserNumber}`][fuelType] = calculateFuel({
              opening: opening(dispenserNumber, fuelType),
              closing: entry.closing,
              price: entry.sellingPrice,
            });
          }
        }
      } catch (error) {
        throw new AppError(error instanceof Error ? error.message : "Invalid fuel readings.", 400);
      }

      const dispenserReadings = ([1, 2] as const).flatMap(dispenserNumber =>
        (["MS", "HSD"] as const).map(fuelType => {
          const fuel = calculated[`dispenser${dispenserNumber}`][fuelType];
          const entry = input[`dispenser${dispenserNumber}`][fuelType];
          return {
            dispenserNumber,
            fuelType,
            opening: opening(dispenserNumber, fuelType),
            closing: entry.closing,
            litresSold: fuel.litresSold,
            sellingPrice: entry.sellingPrice,
            totalSalesPaise: fuel.totalSalesPaise,
          };
        }),
      );
      const aggregate = (fuelType: FuelType) => {
        const readings = dispenserReadings.filter(reading => reading.fuelType === fuelType);
        const litresSold = readings.reduce((sum, reading) => sum + reading.litresSold, 0);
        const totalSalesPaise = readings.reduce((sum, reading) => sum + reading.totalSalesPaise, 0);
        return {
          opening: readings.reduce((sum, reading) => sum + reading.opening, 0),
          closing: readings.reduce((sum, reading) => sum + reading.closing, 0),
          litresSold,
          sellingPrice: litresSold > 0 ? totalSalesPaise / 100 / litresSold : readings[0].sellingPrice,
          totalSalesPaise,
        };
      };
      const ms = aggregate("MS");
      const hsd = aggregate("HSD");
      const stockBefore = {
        MS: settings.msStockLitres,
        HSD: settings.hsdStockLitres,
      };
      const updateStock = (fuelType: FuelType, litresSold: number) => {
        const available = settings[fuelType === "MS" ? "msStockLitres" : "hsdStockLitres"];
        const remaining = Number((available - litresSold).toFixed(3));
        if (remaining < 0) {
          throw new AppError(
            `Insufficient ${fuelType} stock: ${available.toFixed(3)} L available, ${litresSold.toFixed(3)} L sold.`,
            400,
          );
        }
        if (fuelType === "MS") settings.msStockLitres = remaining;
        else settings.hsdStockLitres = remaining;
      };
      updateStock("MS", ms.litresSold);
      updateStock("HSD", hsd.litresSold);
      await settings.save({ session });
      const totalSalesPaise = ms.totalSalesPaise + hsd.totalSalesPaise;
      const cashPaise = Math.round(input.cashCollection * 100);
      const onlinePaise = Math.round(input.onlineCollection * 100);
      const deposits = await BankDeposit.aggregate([
        { $match: { dateKey: input.dateKey, source: "cash" } },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).session(session);
      const depositPaise = deposits[0]?.total ?? 0;
      let closingCashPaise: number;
      try {
        closingCashPaise = Math.round(calculateClosingCash(openingCash, cashPaise / 100, depositPaise / 100) * 100);
      } catch (error) {
        throw new AppError(error instanceof Error ? error.message : "Invalid counter cash calculation.", 400);
      }

      const record = new DailyRecord({
        dateKey: input.dateKey,
        readings: {
          MS: ms,
          HSD: hsd,
        },
        dispenserReadings,
        totalFuelSalesPaise: totalSalesPaise,
        cashCollectionPaise: cashPaise,
        onlineCollectionPaise: onlinePaise,
        collectionDifferencePaise: totalSalesPaise - cashPaise - onlinePaise,
        openingCounterCashPaise: Math.round(openingCash * 100),
        closingCounterCashPaise: closingCashPaise,
        remarks: input.remarks ?? "",
        supervisorId,
      });
      await record.save({ session });
      await AuditLog.create([{
        userId: record.supervisorId,
        action: "stock deducted",
        recordType: "DailyRecord",
        recordId: record._id.toString(),
        previousData: stockBefore,
        updatedData: {
          MS: { soldLitres: ms.litresSold, remainingLitres: settings.msStockLitres },
          HSD: { soldLitres: hsd.litresSold, remainingLitres: settings.hsdStockLitres },
        },
        reason: `Daily fuel sales deducted from stock for ${input.dateKey}`,
      }], { session });
      return record;
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new AppError("A daily record already exists for this date.", 409);
    throw error;
  }
}
