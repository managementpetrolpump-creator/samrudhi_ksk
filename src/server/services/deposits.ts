import mongoose, { type HydratedDocument } from "mongoose";
import type { DepositInput } from "@/features/deposits/schemas/deposit";
import { AppError } from "@/server/errors";
import BankDeposit, { type IBankDeposit } from "@/server/models/BankDeposit";
import DailyRecord from "@/server/models/DailyRecord";
import { withMongoTransaction } from "@/server/db/transaction";

export async function createDeposit(input: DepositInput, enteredBy: string): Promise<{
  deposit: HydratedDocument<IBankDeposit>;
  closingCounterCash: number;
}> {
  const amountPaise = Math.round(input.amount * 100);
  if (amountPaise < 1) throw new AppError("Deposit amount must be at least one paisa.", 400);

  const depositDate = new Date(`${input.depositDate}T00:00:00.000Z`);
  return withMongoTransaction(async session => {
    const record = await DailyRecord.findOne({ dateKey: input.dateKey }).session(session);
    if (!record) throw new AppError("Create the daily fuel record before adding deposits.", 404);

    let closingCounterCashPaise = record.closingCounterCashPaise;
    if (input.source === "cash") {
      const totals = await BankDeposit.aggregate([
        { $match: { dailyRecordId: record._id, source: "cash" } },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).session(session);
      const availableCashPaise = record.openingCounterCashPaise + record.cashCollectionPaise - (totals[0]?.total ?? 0);
      if (amountPaise > availableCashPaise) {
        throw new AppError("Cash deposit exceeds available counter cash.", 400);
      }
      closingCounterCashPaise = availableCashPaise - amountPaise;
    }

    const deposit = new BankDeposit({
      dailyRecordId: record._id,
      dateKey: input.dateKey,
      depositDate,
      amountPaise,
      source: input.source,
      bankName: input.bankName,
      referenceNumber: input.referenceNumber ?? "",
      remarks: input.remarks ?? "",
      enteredBy: new mongoose.Types.ObjectId(enteredBy),
    });
    await deposit.save({ session });

    if (input.source === "cash") {
      record.closingCounterCashPaise = closingCounterCashPaise;
      await record.save({ session });
    }

    return { deposit, closingCounterCash: closingCounterCashPaise / 100 };
  });
}
