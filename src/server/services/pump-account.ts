import mongoose from "mongoose";
import type {
  PumpAccountMoneyInInput,
  PumpAccountOpeningBalanceInput,
} from "@/features/pump-account/schemas/entry";
import { AppError, isDuplicateKeyError } from "@/server/errors";
import { withMongoTransaction } from "@/server/db/transaction";
import AuditLog from "@/server/models/AuditLog";
import PumpAccountEntry from "@/server/models/PumpAccountEntry";

function amountToPaise(amount: number) {
  const amountPaise = Math.round(amount * 100);
  if (!Number.isSafeInteger(amountPaise)) {
    throw new AppError("Enter an account amount within the supported range.", 400);
  }
  return amountPaise;
}

function moneyInMatches(
  existing: { entryType: string; dateKey: string; amountPaise: number; note: string },
  input: PumpAccountMoneyInInput,
  amountPaise: number,
) {
  return existing.entryType === "money_in"
    && existing.dateKey === input.dateKey
    && existing.amountPaise === amountPaise
    && existing.note === input.note.trim();
}

export async function setPumpAccountOpeningBalance(
  input: PumpAccountOpeningBalanceInput,
  userId: string,
) {
  if (!mongoose.Types.ObjectId.isValid(userId)) throw new AppError("Invalid staff account.", 403);
  const amountPaise = amountToPaise(input.amount);
  const accountUserId = new mongoose.Types.ObjectId(userId);

  try {
    return await withMongoTransaction(async session => {
      const existing = await PumpAccountEntry.findOne({ entryType: "opening_balance" }).session(session);
      if (existing) {
        if (
          existing.dateKey === input.dateKey
          && existing.amountPaise === amountPaise
          && existing.note === input.note.trim()
        ) {
          return { entry: existing, changed: false };
        }

        const previousData = existing.toObject();
        existing.dateKey = input.dateKey;
        existing.amountPaise = amountPaise;
        existing.note = input.note.trim();
        existing.updatedBy = accountUserId;
        await existing.save({ session });
        await AuditLog.create([{
          userId: accountUserId,
          action: "updated",
          recordType: "PumpAccountEntry",
          recordId: existing._id.toString(),
          previousData,
          updatedData: existing.toObject(),
          reason: `Pump account opening balance updated. ${input.note.trim()}`,
        }], { session });
        return { entry: existing, changed: true };
      }

      const [entry] = await PumpAccountEntry.create([{
        entryType: "opening_balance",
        dateKey: input.dateKey,
        amountPaise,
        note: input.note.trim(),
        createdBy: accountUserId,
      }], { session });
      await AuditLog.create([{
        userId: accountUserId,
        action: "created",
        recordType: "PumpAccountEntry",
        recordId: entry._id.toString(),
        updatedData: entry.toObject(),
        reason: `Pump account opening balance set. ${input.note.trim()}`,
      }], { session });
      return { entry, changed: true };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError("The opening balance was saved at the same time by another user. Reload the page and try again.", 409);
    }
    throw error;
  }
}

export async function recordPumpAccountMoneyIn(
  input: PumpAccountMoneyInInput,
  userId: string,
  idempotencyKey: string,
) {
  if (!mongoose.Types.ObjectId.isValid(userId)) throw new AppError("Invalid staff account.", 403);
  const amountPaise = amountToPaise(input.amount);
  if (amountPaise < 1) throw new AppError("Money added must be at least one paisa.", 400);
  const accountUserId = new mongoose.Types.ObjectId(userId);

  try {
    return await withMongoTransaction(async session => {
      const existing = await PumpAccountEntry.findOne({ idempotencyKey }).session(session);
      if (existing) {
        if (!moneyInMatches(existing, input, amountPaise)) {
          throw new AppError("This submission key was already used for a different account entry.", 409);
        }
        return { entry: existing, duplicate: true };
      }

      const openingBalance = await PumpAccountEntry.exists({ entryType: "opening_balance" }).session(session);
      if (!openingBalance) {
        throw new AppError("Set the pump account opening balance before adding money.", 409);
      }

      const [entry] = await PumpAccountEntry.create([{
        entryType: "money_in",
        dateKey: input.dateKey,
        amountPaise,
        note: input.note.trim(),
        idempotencyKey,
        createdBy: accountUserId,
      }], { session });
      await AuditLog.create([{
        userId: accountUserId,
        action: "created",
        recordType: "PumpAccountEntry",
        recordId: entry._id.toString(),
        updatedData: entry.toObject(),
        reason: `Money added to pump account. ${input.note.trim()}`,
      }], { session });
      return { entry, duplicate: false };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const existing = await PumpAccountEntry.findOne({ idempotencyKey });
      if (existing) {
        if (!moneyInMatches(existing, input, amountPaise)) {
          throw new AppError("This submission key was already used for a different account entry.", 409);
        }
        return { entry: existing, duplicate: true };
      }
    }
    throw error;
  }
}

export async function getPumpAccountBalance() {
  const [openingBalance, [moneyInTotals]] = await Promise.all([
    PumpAccountEntry.findOne({ entryType: "opening_balance" }).lean(),
    PumpAccountEntry.aggregate<{ totalMoneyInPaise: number }>([
      { $match: { entryType: "money_in" } },
      { $group: { _id: null, totalMoneyInPaise: { $sum: "$amountPaise" } } },
    ]),
  ]);
  const totalMoneyInPaise = moneyInTotals?.totalMoneyInPaise ?? 0;

  return {
    openingBalance,
    totalMoneyInPaise,
    currentBalancePaise: (openingBalance?.amountPaise ?? 0) + totalMoneyInPaise,
  };
}

export async function getPumpAccountSnapshot() {
  const [balance, moneyInEntries] = await Promise.all([
    getPumpAccountBalance(),
    PumpAccountEntry.find({ entryType: "money_in" }).sort({ dateKey: -1, createdAt: -1 }).limit(100).lean(),
  ]);
  return { ...balance, moneyInEntries };
}
