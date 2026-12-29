import mongoose from "mongoose";
import type { FuelPurchaseInput, FuelStockCountInput, FuelType } from "@/features/fuel/schemas/inventory";
import { AppError, isDuplicateKeyError } from "@/server/errors";
import { withMongoTransaction } from "@/server/db/transaction";
import AuditLog from "@/server/models/AuditLog";
import FuelPurchase from "@/server/models/FuelPurchase";
import FuelStockCount from "@/server/models/FuelStockCount";
import PumpSettings from "@/server/models/PumpSettings";

function roundLitres(litres: number) {
  return Math.round(litres * 1000) / 1000;
}

function purchaseMatches(existing: {
  fuelType: FuelType;
  dateKey: string;
  supplierName: string;
  litres: number;
  buyingPricePaise: number;
  invoiceNumber: string;
  remarks: string;
}, input: FuelPurchaseInput, litres: number, buyingPricePaise: number) {
  return existing.fuelType === input.fuelType
    && existing.dateKey === input.dateKey
    && existing.supplierName === input.supplierName.trim()
    && existing.litres === litres
    && existing.buyingPricePaise === buyingPricePaise
    && existing.invoiceNumber === (input.invoiceNumber?.trim() || "")
    && existing.remarks === (input.remarks?.trim() || "");
}

function countMatches(existing: {
  fuelType: FuelType;
  dateKey: string;
  physicalLitres: number;
  reason: string;
}, input: FuelStockCountInput, physicalLitres: number) {
  return existing.fuelType === input.fuelType
    && existing.dateKey === input.dateKey
    && existing.physicalLitres === physicalLitres
    && existing.reason === input.reason.trim();
}

export async function recordFuelPurchase(input: FuelPurchaseInput, userId: string, idempotencyKey: string) {
  if (!mongoose.Types.ObjectId.isValid(userId)) throw new AppError("Invalid staff account.", 403);
  const litres = roundLitres(input.litres);
  const buyingPricePaise = Math.round(input.buyingPrice * 100);
  const totalCostPaise = Math.round(litres * buyingPricePaise);
  if (litres <= 0 || !Number.isSafeInteger(totalCostPaise) || totalCostPaise < 1) {
    throw new AppError("Enter a valid fuel quantity and buying rate.", 400);
  }

  try {
    return await withMongoTransaction(async session => {
      const existing = await FuelPurchase.findOne({ idempotencyKey }).session(session);
      if (existing) {
        if (!purchaseMatches(existing, input, litres, buyingPricePaise)) {
          throw new AppError("This submission key was already used for a different purchase.", 409);
        }
        return { purchase: existing, duplicate: true };
      }

      const settings = await PumpSettings.findOne({ key: "main" }).session(session);
      if (!settings) throw new AppError("Pump settings are not initialized.", 503);
      const stockField = input.fuelType === "MS" ? "msStockLitres" : "hsdStockLitres";
      const buyingPriceField = input.fuelType === "MS" ? "msBuyingPricePaise" : "hsdBuyingPricePaise";
      const previousStock = settings[stockField];
      settings[stockField] = roundLitres(previousStock + litres);
      settings[buyingPriceField] = buyingPricePaise;
      await settings.save({ session });

      const [purchase] = await FuelPurchase.create([{
        ...input,
        supplierName: input.supplierName.trim(),
        litres,
        buyingPricePaise,
        totalCostPaise,
        invoiceNumber: input.invoiceNumber?.trim() || "",
        remarks: input.remarks?.trim() || "",
        idempotencyKey,
        createdBy: new mongoose.Types.ObjectId(userId),
      }], { session });

      await AuditLog.create([{
        userId: new mongoose.Types.ObjectId(userId),
        action: "created",
        recordType: "FuelPurchase",
        recordId: purchase._id.toString(),
        updatedData: purchase.toObject(),
        reason: `${input.fuelType} bulk fuel purchase received; stock increased from ${previousStock} L to ${settings[stockField]} L`,
      }], { session });

      return { purchase, duplicate: false };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const existing = await FuelPurchase.findOne({ idempotencyKey });
      if (existing) {
        if (!purchaseMatches(existing, input, litres, buyingPricePaise)) {
          throw new AppError("This submission key was already used for a different purchase.", 409);
        }
        return { purchase: existing, duplicate: true };
      }
    }
    throw error;
  }
}

export async function recordFuelStockCount(input: FuelStockCountInput, userId: string, idempotencyKey: string) {
  if (!mongoose.Types.ObjectId.isValid(userId)) throw new AppError("Invalid staff account.", 403);
  const physicalLitres = roundLitres(input.physicalLitres);

  try {
    return await withMongoTransaction(async session => {
      const existing = await FuelStockCount.findOne({ idempotencyKey }).session(session);
      if (existing) {
        if (!countMatches(existing, input, physicalLitres)) {
          throw new AppError("This submission key was already used for a different stock count.", 409);
        }
        return { stockCount: existing, duplicate: true };
      }

      const settings = await PumpSettings.findOne({ key: "main" }).session(session);
      if (!settings) throw new AppError("Pump settings are not initialized.", 503);
      const stockField = input.fuelType === "MS" ? "msStockLitres" : "hsdStockLitres";
      const bookLitres = roundLitres(settings[stockField]);
      const varianceLitres = roundLitres(physicalLitres - bookLitres);
      settings[stockField] = physicalLitres;
      await settings.save({ session });

      const [stockCount] = await FuelStockCount.create([{
        fuelType: input.fuelType,
        dateKey: input.dateKey,
        bookLitres,
        physicalLitres,
        varianceLitres,
        reason: input.reason.trim(),
        idempotencyKey,
        createdBy: new mongoose.Types.ObjectId(userId),
      }], { session });

      await AuditLog.create([{
        userId: new mongoose.Types.ObjectId(userId),
        action: "reconciled",
        recordType: "FuelStockCount",
        recordId: stockCount._id.toString(),
        previousData: { bookLitres },
        updatedData: stockCount.toObject(),
        reason: `${input.fuelType} physical stock count reconciled; variance ${varianceLitres} L. ${input.reason.trim()}`,
      }], { session });

      return { stockCount, duplicate: false };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const existing = await FuelStockCount.findOne({ idempotencyKey });
      if (existing) {
        if (!countMatches(existing, input, physicalLitres)) {
          throw new AppError("This submission key was already used for a different stock count.", 409);
        }
        return { stockCount: existing, duplicate: true };
      }
    }
    throw error;
  }
}
