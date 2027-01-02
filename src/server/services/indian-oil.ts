import mongoose from "mongoose";
import type {
  IndianOilSummary,
  IndianOilTransactionEditInput,
  IndianOilTransactionInput,
} from "@/features/indian-oil/schemas/transaction";
import { AppError, isDuplicateKeyError } from "@/server/errors";
import { withMongoTransaction } from "@/server/db/transaction";
import AuditLog from "@/server/models/AuditLog";
import IndianOilTransaction from "@/server/models/IndianOilTransaction";

function amountToPaise(amount: number) {
  const amountPaise = Math.round(amount * 100);
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 1) {
    throw new AppError("Amount must be at least ₹0.01.", 400);
  }
  return amountPaise;
}

function matchesEntry(
  existing: { entryType: string; dateKey: string; amountPaise: number; paymentMode: string; referenceNumber: string; remarks: string },
  input: IndianOilTransactionInput,
  amountPaise: number,
) {
  return existing.entryType === input.entryType
    && existing.dateKey === input.dateKey
    && existing.amountPaise === amountPaise
    && existing.paymentMode === input.paymentMode
    && existing.referenceNumber === (input.referenceNumber?.trim() || "")
    && existing.remarks === (input.remarks?.trim() || "");
}

function monthRange(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  const nextMonth = month === 12
    ? `${year + 1}-01`
    : `${year}-${String(month + 1).padStart(2, "0")}`;
  return { start: `${monthKey}-01`, end: `${nextMonth}-01` };
}

export async function getIndianOilSummary(today: string, monthKey: string): Promise<IndianOilSummary> {
  const month = monthRange(monthKey);
  const [summary] = await IndianOilTransaction.aggregate<IndianOilSummary>([
    { $match: { reversedAt: { $exists: false } } },
    {
      $group: {
        _id: null,
        todayPaymentPaise: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$entryType", "payment"] }, { $eq: ["$dateKey", today] }] },
              "$amountPaise",
              0,
            ],
          },
        },
        monthPaymentPaise: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$entryType", "payment"] },
                  { $gte: ["$dateKey", month.start] },
                  { $lt: ["$dateKey", month.end] },
                ],
              },
              "$amountPaise",
              0,
            ],
          },
        },
        totalPaymentPaise: {
          $sum: { $cond: [{ $eq: ["$entryType", "payment"] }, "$amountPaise", 0] },
        },
        monthCommissionPaise: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$entryType", "commission"] },
                  { $gte: ["$dateKey", month.start] },
                  { $lt: ["$dateKey", month.end] },
                ],
              },
              "$amountPaise",
              0,
            ],
          },
        },
        totalCommissionPaise: {
          $sum: { $cond: [{ $eq: ["$entryType", "commission"] }, "$amountPaise", 0] },
        },
        monthLogChargePaise: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$entryType", "log_charge"] },
                  { $gte: ["$dateKey", month.start] },
                  { $lt: ["$dateKey", month.end] },
                ],
              },
              "$amountPaise",
              0,
            ],
          },
        },
        totalLogChargePaise: {
          $sum: { $cond: [{ $eq: ["$entryType", "log_charge"] }, "$amountPaise", 0] },
        },
        monthEmiPaise: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$entryType", "emi"] },
                  { $gte: ["$dateKey", month.start] },
                  { $lt: ["$dateKey", month.end] },
                ],
              },
              "$amountPaise",
              0,
            ],
          },
        },
        totalEmiPaise: {
          $sum: { $cond: [{ $eq: ["$entryType", "emi"] }, "$amountPaise", 0] },
        },
      },
    },
    { $project: { _id: 0 } },
  ]);
  return summary ?? {
    todayPaymentPaise: 0,
    monthPaymentPaise: 0,
    totalPaymentPaise: 0,
    monthCommissionPaise: 0,
    totalCommissionPaise: 0,
    monthLogChargePaise: 0,
    totalLogChargePaise: 0,
    monthEmiPaise: 0,
    totalEmiPaise: 0,
  };
}

export async function recordIndianOilTransaction(
  input: IndianOilTransactionInput,
  userId: string,
  idempotencyKey: string,
) {
  const amountPaise = amountToPaise(input.amount);
  if (!mongoose.Types.ObjectId.isValid(userId)) throw new AppError("Invalid staff account.", 403);

  try {
    return await withMongoTransaction(async session => {
      const existing = await IndianOilTransaction.findOne({ idempotencyKey }).session(session);
      if (existing) {
        if (!matchesEntry(existing, input, amountPaise)) {
          throw new AppError("This submission key was already used for a different entry.", 409);
        }
        return { transaction: existing, duplicate: true };
      }

      const [transaction] = await IndianOilTransaction.create([{
        entryType: input.entryType,
        dateKey: input.dateKey,
        amountPaise,
        paymentMode: input.paymentMode,
        referenceNumber: input.referenceNumber?.trim() || "",
        remarks: input.remarks?.trim() || "",
        idempotencyKey,
        createdBy: new mongoose.Types.ObjectId(userId),
      }], { session });

      await AuditLog.create([{
        userId: new mongoose.Types.ObjectId(userId),
        action: "created",
        recordType: "IndianOilTransaction",
        recordId: transaction._id.toString(),
        updatedData: transaction.toObject(),
        reason: {
          payment: "Indian Oil supplier payment recorded",
          commission: "Indian Oil commission credit recorded separately",
          log_charge: "Indian Oil log charge recorded separately",
          emi: "Indian Oil EMI recorded separately",
        }[input.entryType],
      }], { session });

      return { transaction, duplicate: false };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const existing = await IndianOilTransaction.findOne({ idempotencyKey });
      if (existing) {
        if (!matchesEntry(existing, input, amountPaise)) {
          throw new AppError("This submission key was already used for a different entry.", 409);
        }
        return { transaction: existing, duplicate: true };
      }
    }
    throw error;
  }
}

export async function updateIndianOilTransaction(
  transactionId: string,
  input: IndianOilTransactionEditInput,
  userId: string,
) {
  if (!mongoose.Types.ObjectId.isValid(transactionId) || !mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError("Invalid Indian Oil entry.", 400);
  }
  const amountPaise = amountToPaise(input.amount);

  return withMongoTransaction(async session => {
    const transaction = await IndianOilTransaction.findOne({
      _id: transactionId,
      reversedAt: { $exists: false },
    }).session(session);
    if (!transaction) throw new AppError("Active Indian Oil entry not found.", 404);

    const previousData = transaction.toObject();
    transaction.dateKey = input.dateKey;
    transaction.amountPaise = amountPaise;
    transaction.paymentMode = input.paymentMode;
    transaction.referenceNumber = input.referenceNumber?.trim() || "";
    transaction.remarks = input.remarks?.trim() || "";
    await transaction.save({ session });

    await AuditLog.create([{
      userId: new mongoose.Types.ObjectId(userId),
      action: "updated",
      recordType: "IndianOilTransaction",
      recordId: transaction._id.toString(),
      previousData,
      updatedData: transaction.toObject(),
      reason: input.reason,
    }], { session });

    return { transaction };
  });
}

export async function reverseIndianOilTransaction(transactionId: string, reason: string, userId: string) {
  if (!mongoose.Types.ObjectId.isValid(transactionId) || !mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError("Invalid Indian Oil entry.", 400);
  }
  const trimmedReason = reason.trim();
  if (!trimmedReason || trimmedReason.length > 500) {
    throw new AppError("Enter a reason for reversing this entry.", 400);
  }

  return withMongoTransaction(async session => {
    const transaction = await IndianOilTransaction.findOne({
      _id: transactionId,
      reversedAt: { $exists: false },
    }).session(session);
    if (!transaction) throw new AppError("Active Indian Oil entry not found.", 404);

    const previousData = transaction.toObject();
    transaction.reversedAt = new Date();
    transaction.reversalReason = trimmedReason;
    await transaction.save({ session });

    await AuditLog.create([{
      userId: new mongoose.Types.ObjectId(userId),
      action: "reversed",
      recordType: "IndianOilTransaction",
      recordId: transaction._id.toString(),
      previousData,
      updatedData: transaction.toObject(),
      reason: trimmedReason,
    }], { session });

    return { transaction };
  });
}
