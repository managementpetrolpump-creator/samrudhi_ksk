import mongoose from "mongoose";
import type { FuelInventoryOpeningInput } from "@/features/reports/schemas/inventory-opening";
import { AppError, isDuplicateKeyError } from "@/server/errors";
import { withMongoTransaction } from "@/server/db/transaction";
import AuditLog from "@/server/models/AuditLog";
import FuelInventoryOpening from "@/server/models/FuelInventoryOpening";

function toPaise(amount: number) {
  const amountPaise = Math.round(amount * 100);
  if (!Number.isSafeInteger(amountPaise)) {
    throw new AppError("Enter opening inventory values within the supported range.", 400);
  }
  return amountPaise;
}

export async function setFuelInventoryOpening(input: FuelInventoryOpeningInput, userId: string) {
  if (!mongoose.Types.ObjectId.isValid(userId)) throw new AppError("Invalid staff account.", 403);
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const values = {
    dateKey: input.dateKey,
    msOpeningLitres: Number(input.MS.litres.toFixed(3)),
    msOpeningValuePaise: toPaise(input.MS.value),
    hsdOpeningLitres: Number(input.HSD.litres.toFixed(3)),
    hsdOpeningValuePaise: toPaise(input.HSD.value),
    note: input.note.trim(),
  };

  try {
    return await withMongoTransaction(async session => {
      const existing = await FuelInventoryOpening.findOne({ key: "main" }).session(session);
      if (existing) {
        if (
          existing.dateKey === values.dateKey
          && existing.msOpeningLitres === values.msOpeningLitres
          && existing.msOpeningValuePaise === values.msOpeningValuePaise
          && existing.hsdOpeningLitres === values.hsdOpeningLitres
          && existing.hsdOpeningValuePaise === values.hsdOpeningValuePaise
          && existing.note === values.note
        ) {
          return { openingInventory: existing, changed: false };
        }

        const previousData = existing.toObject();
        Object.assign(existing, values, { updatedBy: userObjectId });
        await existing.save({ session });
        await AuditLog.create([{
          userId: userObjectId,
          action: "updated",
          recordType: "FuelInventoryOpening",
          recordId: existing._id.toString(),
          previousData,
          updatedData: existing.toObject(),
          reason: `Opening fuel inventory valuation updated. ${values.note}`,
        }], { session });
        return { openingInventory: existing, changed: true };
      }

      const [openingInventory] = await FuelInventoryOpening.create([{
        key: "main",
        ...values,
        createdBy: userObjectId,
      }], { session });
      await AuditLog.create([{
        userId: userObjectId,
        action: "created",
        recordType: "FuelInventoryOpening",
        recordId: openingInventory._id.toString(),
        updatedData: openingInventory.toObject(),
        reason: `Opening fuel inventory valuation recorded. ${values.note}`,
      }], { session });
      return { openingInventory, changed: true };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError("Opening fuel inventory was saved by another user. Reload the report and try again.", 409);
    }
    throw error;
  }
}
