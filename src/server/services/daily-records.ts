import type { HydratedDocument } from "mongoose";
import type { DailyEntryInput } from "@/features/daily-records/schemas/entry";
import { calculateClosingCash, calculateFuel } from "@/lib/calculations";
import { AppError, isDuplicateKeyError } from "@/server/errors";
import BankDeposit from "@/server/models/BankDeposit";
import DailyRecord, { type IDailyRecord } from "@/server/models/DailyRecord";
import PumpSettings from "@/server/models/PumpSettings";
import { withMongoTransaction } from "@/server/db/transaction";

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
      const openingMS = previous?.readings.MS.closing ?? settings.initialMSReading;
      const openingHSD = previous?.readings.HSD.closing ?? settings.initialHSDReading;
      const openingCash = previous?.closingCounterCashPaise != null
        ? previous.closingCounterCashPaise / 100
        : settings.initialCounterCashPaise / 100;

      if (Math.abs(openingCash - input.openingCounterCash) > 0.01) {
        throw new AppError(`Opening counter cash must match previous closing balance (${openingCash.toFixed(2)}).`, 400);
      }

      let ms;
      let hsd;
      try {
        ms = calculateFuel({ opening: openingMS, closing: input.MS.closing, price: input.MS.sellingPrice });
        hsd = calculateFuel({ opening: openingHSD, closing: input.HSD.closing, price: input.HSD.sellingPrice });
      } catch (error) {
        throw new AppError(error instanceof Error ? error.message : "Invalid fuel readings.", 400);
      }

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
          MS: { opening: openingMS, closing: input.MS.closing, litresSold: ms.litresSold, sellingPrice: input.MS.sellingPrice, totalSalesPaise: ms.totalSalesPaise },
          HSD: { opening: openingHSD, closing: input.HSD.closing, litresSold: hsd.litresSold, sellingPrice: input.HSD.sellingPrice, totalSalesPaise: hsd.totalSalesPaise },
        },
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
      return record;
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new AppError("A daily record already exists for this date.", 409);
    throw error;
  }
}
