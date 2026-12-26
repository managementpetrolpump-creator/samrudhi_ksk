import mongoose from "mongoose";
import { AppError } from "@/server/errors";
import Party from "@/server/models/Party";
import DailyExpense, { ExpenseCategory } from "@/server/models/DailyExpense";
import PartyPayment from "@/server/models/PartyPayment";
import PartyAdvance from "@/server/models/PartyAdvance";
import PartyTransaction from "@/server/models/PartyTransaction";
import AuditLog from "@/server/models/AuditLog";
import User from "@/server/models/User";
import { withMongoTransaction } from "@/server/db/transaction";

export type ExpenseInput = {
  dateKey: string;
  category: ExpenseCategory;
  amount: number;
  description?: string;
  partyName?: string;
  partyContact?: string;
  openingBalance?: number;
  paymentMethod?: "cash" | "upi" | "bank";
  employeeName?: string;
  referenceNumber?: string;
  idempotencyKey?: string;
  applyAdvance?: boolean;
};

export type PartyPaymentInput = {
  partyId: string;
  amount: number;
  paymentDate: string;
  method: "cash" | "upi" | "bank" | "other";
  referenceNumber?: string;
  remarks?: string;
  idempotencyKey?: string;
  expenseId?: string;
};

export type PartyAdvanceInput = {
  partyId: string;
  amount: number;
  paymentDate: string;
  method: "cash" | "upi" | "bank" | "other";
  referenceNumber?: string;
  remarks?: string;
  idempotencyKey?: string;
};

function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

async function resolveCreatorId(userId: string) {
  if (mongoose.Types.ObjectId.isValid(userId)) return new mongoose.Types.ObjectId(userId);
  const fallback = await User.findOne({ role: "supervisor", isActive: true }).sort({ createdAt: 1 }).select("_id");
  if (!fallback) throw new AppError("No active staff account is available.", 403);
  return fallback._id;
}

export async function createExpense(input: ExpenseInput, userId: string) {
  const amountPaise = Math.round(input.amount * 100);
  if (!Number.isInteger(amountPaise) || amountPaise < 1) throw new AppError("Amount must be greater than zero.", 400);

  return withMongoTransaction(async session => {
    const creatorId = await resolveCreatorId(userId);
    if (input.idempotencyKey) {
      const existing = await DailyExpense.findOne({ idempotencyKey: input.idempotencyKey }).session(session);
      if (existing) return { success: true, expense: existing, party: existing.partyId ? await Party.findById(existing.partyId).session(session) : null, duplicate: true };
    }
    let party = null;
    const shouldLinkParty = input.category === "party_outstanding" || input.category === "party_credit_purchase";
    const isCreditPurchase = input.category === "party_credit_purchase";

    if (shouldLinkParty) {
      const name = input.partyName?.trim();
      if (!name) throw new AppError("Party name is required for party expenses and advances.", 400);
      const normalizedName = normalizeName(name);
      party = await Party.findOne({ normalizedName }).session(session);
      if (!party) {
        const openingPaise = Math.round((input.openingBalance || 0) * 100);
        const [created] = await Party.create([{
          name,
          normalizedName,
          contactNumber: input.partyContact?.trim() || "",
          openingBalancePaise: openingPaise,
          outstandingPaise: openingPaise,
          paidPaise: 0,
          advancePaise: 0,
          status: openingPaise > 0 ? "open" : "closed",
          createdBy: creatorId,
        }], { session });
        party = created;
        if (openingPaise > 0) {
          await PartyTransaction.create([{ partyId: party._id, partyName: party.name, type: "debit", amountPaise: openingPaise, dateKey: input.dateKey, transactionDate: new Date(input.dateKey), sourceType: "opening", description: "Opening party balance", createdBy: creatorId }], { session });
        }
      }
    }

    let advanceAppliedPaise = 0;
    const advanceApplications: { advanceId: mongoose.Types.ObjectId; amountPaise: number }[] = [];
    if (party && isCreditPurchase && input.applyAdvance) {
      let advanceNeeded = amountPaise;
      const advances = await PartyAdvance.find({
        partyId: party._id,
        remainingPaise: { $gt: 0 },
        status: "available",
        reversedAt: { $exists: false },
      }).sort({ paymentDate: 1, createdAt: 1 }).session(session);
      for (const advance of advances) {
        if (advanceNeeded <= 0) break;
        const applied = Math.min(advance.remainingPaise, advanceNeeded);
        advance.usedPaise += applied;
        advance.remainingPaise -= applied;
        advance.status = advance.remainingPaise === 0 ? "used" : "available";
        await advance.save({ session });
        advanceNeeded -= applied;
        advanceAppliedPaise += applied;
        advanceApplications.push({ advanceId: advance._id, amountPaise: applied });
      }
    }

    const outstandingFromExpense = isCreditPurchase
      ? amountPaise - advanceAppliedPaise
      : shouldLinkParty
        ? amountPaise
        : 0;
    const [expense] = await DailyExpense.create([{
      dateKey: input.dateKey,
      category: input.category,
      description: input.description?.trim() || "",
      amountPaise,
      paidPaise: advanceAppliedPaise,
      outstandingPaise: outstandingFromExpense,
      advanceAppliedPaise,
      partyId: party?._id,
      partyName: party?.name || "",
      status: shouldLinkParty ? (outstandingFromExpense === 0 ? "paid" : "open") : "closed",
      paymentMethod: input.paymentMethod || "cash",
      employeeName: input.employeeName?.trim() || "",
      referenceNumber: input.referenceNumber?.trim() || "",
      idempotencyKey: input.idempotencyKey,
      createdBy: creatorId,
    }], { session });
    await AuditLog.create([{ userId: creatorId, action: "created", recordType: "DailyExpense", recordId: expense._id.toString(), updatedData: expense.toObject(), reason: "Financial expense recorded" }], { session });

    if (party) {
      party.outstandingPaise += outstandingFromExpense;
      const availableAdvances = await PartyAdvance.find({ partyId: party._id, reversedAt: { $exists: false }, remainingPaise: { $gt: 0 } }).session(session);
      party.advancePaise = availableAdvances.reduce((sum, advance) => sum + advance.remainingPaise, 0);
      party.status = party.outstandingPaise > 0 ? "open" : "closed";
      await party.save({ session });
      await PartyTransaction.create([{
        partyId: party._id,
        partyName: party.name,
        type: "debit",
        amountPaise,
        dateKey: input.dateKey,
        transactionDate: new Date(input.dateKey),
        sourceType: "expense",
        sourceId: expense._id.toString(),
        description: input.description?.trim() || "",
        referenceNumber: input.referenceNumber?.trim() || "",
        createdBy: creatorId,
      }], { session });
      if (advanceApplications.length > 0) {
        await PartyTransaction.create(advanceApplications.map(application => ({
          partyId: party._id,
          partyName: party.name,
          type: "credit",
          amountPaise: application.amountPaise,
          dateKey: input.dateKey,
          transactionDate: new Date(input.dateKey),
          sourceType: "advance_applied",
          sourceId: expense._id.toString(),
          advanceId: application.advanceId,
          description: "Available party advance applied",
          createdBy: creatorId,
        })), { session, ordered: true });
      }
    }

    return { success: true, expense, party };
  });
}

export async function givePartyAdvance(input: PartyAdvanceInput, userId: string) {
  const amountPaise = Math.round(input.amount * 100);
  if (!Number.isInteger(amountPaise) || amountPaise < 1) throw new AppError("Advance amount must be greater than zero.", 400);
  if (!mongoose.Types.ObjectId.isValid(input.partyId)) throw new AppError("Invalid party.", 400);

  return withMongoTransaction(async session => {
    const creatorId = await resolveCreatorId(userId);
    if (input.idempotencyKey) {
      const existing = await PartyAdvance.findOne({ idempotencyKey: input.idempotencyKey }).session(session);
      if (existing) {
        const party = await Party.findById(existing.partyId).session(session);
        return { success: true, advance: existing, party, duplicate: true };
      }

    }
    const party = await Party.findById(input.partyId).session(session);
    if (!party) throw new AppError("Party not found.", 404);

    const [advance] = await PartyAdvance.create([{
      partyId: party._id,
      partyName: party.name,
      amountPaise,
      usedPaise: 0,
      remainingPaise: amountPaise,
      paymentDate: new Date(input.paymentDate),
      dateKey: input.paymentDate,
      method: input.method,
      referenceNumber: input.referenceNumber?.trim() || "",
      remarks: input.remarks?.trim() || "",
      idempotencyKey: input.idempotencyKey,
      status: "available",
      createdBy: creatorId,
    }], { session });
    await PartyTransaction.create([{
      partyId: party._id,
      partyName: party.name,
      type: "credit",
      amountPaise,
      dateKey: input.paymentDate,
      transactionDate: new Date(input.paymentDate),
      sourceType: "advance",
      sourceId: advance._id.toString(),
      description: "Party advance received",
      referenceNumber: input.referenceNumber?.trim() || "",
      createdBy: creatorId,
    }], { session });

    const availableAdvances = await PartyAdvance.find({ partyId: party._id, reversedAt: { $exists: false }, remainingPaise: { $gt: 0 } }).session(session);
    party.advancePaise = availableAdvances.reduce((sum, item) => sum + item.remainingPaise, 0);
    await party.save({ session });
    await AuditLog.create([{ userId: creatorId, action: "created", recordType: "PartyAdvance", recordId: advance._id.toString(), updatedData: advance.toObject(), reason: "Party advance recorded" }], { session });
    return { success: true, advance, party };
  });
}

async function releaseAdvanceApplications(partyId: mongoose.Types.ObjectId, expenseId: string, session: mongoose.ClientSession) {
  const applications = await PartyTransaction.find({
    partyId,
    sourceType: "advance_applied",
    sourceId: expenseId,
    reversedAt: { $exists: false },
  }).session(session);
  if (applications.length === 0) return;

  for (const application of applications.filter(item => item.advanceId)) {
    const advance = await PartyAdvance.findOne({ _id: application.advanceId, partyId }).session(session);
    if (!advance || advance.reversedAt || advance.usedPaise < application.amountPaise) {
      throw new AppError("The party advance allocation is inconsistent and cannot be safely reversed.", 409);
    }
    advance.usedPaise -= application.amountPaise;
    advance.remainingPaise += application.amountPaise;
    advance.status = "available";
    await advance.save({ session });
  }

  const legacyApplications = applications.filter(item => !item.advanceId);
  if (legacyApplications.length > 0) {
    const legacyAmount = legacyApplications.reduce((sum, item) => sum + item.amountPaise, 0);
    const advances = await PartyAdvance.find({
      partyId,
      usedPaise: { $gt: 0 },
      reversedAt: { $exists: false },
    }).sort({ paymentDate: -1, createdAt: -1 }).session(session);
    if (advances.length !== 1 || advances[0].usedPaise < legacyAmount) {
      throw new AppError("This older advance allocation cannot be identified safely. Review the party ledger before correcting it.", 409);
    }
    const [advance] = advances;
    advance.usedPaise -= legacyAmount;
    advance.remainingPaise += legacyAmount;
    advance.status = "available";
    await advance.save({ session });
  }

  await PartyTransaction.updateMany(
    { _id: { $in: applications.map(application => application._id) } },
    { $set: { reversedAt: new Date(), reversalReason: "Related credit purchase corrected" } },
    { session },
  );
}

export async function getPartyCreditTotals() {
  const totals = await PartyTransaction.aggregate<{ _id: mongoose.Types.ObjectId; totalPaise: number }>([
    { $match: { type: "debit", reversedAt: { $exists: false } } },
    { $group: { _id: "$partyId", totalPaise: { $sum: "$amountPaise" } } },
  ]);
  return new Map(totals.map(item => [item._id.toString(), item.totalPaise]));
}

export async function recordPartyPayment(input: PartyPaymentInput, userId: string) {
  const amountPaise = Math.round(input.amount * 100);
  if (!Number.isInteger(amountPaise) || amountPaise < 1) throw new AppError("Payment amount must be greater than zero.", 400);
  if (!mongoose.Types.ObjectId.isValid(input.partyId)) throw new AppError("Invalid party.", 400);

  return withMongoTransaction(async session => {
    const creatorId = await resolveCreatorId(userId);
    if (input.idempotencyKey) {
      const existing = await PartyPayment.findOne({ idempotencyKey: input.idempotencyKey }).session(session);
      if (existing) return { success: true, payment: existing, party: await Party.findById(existing.partyId).session(session), remaining: (await Party.findById(existing.partyId).session(session))?.outstandingPaise || 0, duplicate: true };
    }
    const party = await Party.findById(input.partyId).session(session);
    if (!party) throw new AppError("Party not found.", 404);
    if (party.outstandingPaise <= 0) throw new AppError("This party already has no outstanding balance.", 409);
    if (amountPaise > party.outstandingPaise) throw new AppError("Payment cannot exceed the party's outstanding balance.", 400);
    let selectedExpense = null;
    if (input.expenseId) {
      if (!mongoose.Types.ObjectId.isValid(input.expenseId)) throw new AppError("Invalid outstanding transaction.", 400);
      selectedExpense = await DailyExpense.findOne({
        _id: input.expenseId,
        partyId: party._id,
        outstandingPaise: { $gt: 0 },
        deletedAt: { $exists: false },
      }).session(session);
      if (!selectedExpense) throw new AppError("The selected outstanding transaction is not available.", 404);
      if (amountPaise > selectedExpense.outstandingPaise) throw new AppError("Payment cannot exceed the selected transaction balance.", 400);
    }

    const [payment] = await PartyPayment.create([{
      partyId: party._id,
      expenseId: selectedExpense?._id,
      partyName: party.name,
      amountPaise,
      paymentDate: new Date(input.paymentDate),
      dateKey: input.paymentDate,
      method: input.method,
      referenceNumber: input.referenceNumber?.trim() || "",
      remarks: input.remarks?.trim() || "",
      createdBy: creatorId,
      idempotencyKey: input.idempotencyKey,
    }], { session });
    await PartyTransaction.create([{
      partyId: party._id,
      partyName: party.name,
      type: "credit",
      amountPaise,
      dateKey: input.paymentDate,
      transactionDate: new Date(input.paymentDate),
      sourceType: "payment",
      sourceId: payment._id.toString(),
      description: input.remarks?.trim() || "",
      referenceNumber: input.referenceNumber?.trim() || "",
      createdBy: creatorId,
    }], { session });

    let remaining = amountPaise;
    const entries = selectedExpense
      ? [selectedExpense]
      : await DailyExpense.find({
        partyId: party._id,
        outstandingPaise: { $gt: 0 },
        deletedAt: { $exists: false },
      }).sort({ dateKey: 1, createdAt: 1 }).session(session);

    for (const entry of entries) {
      if (remaining <= 0) break;
      const applied = Math.min(entry.outstandingPaise, remaining);
      entry.paidPaise += applied;
      entry.outstandingPaise -= applied;
      entry.status = entry.outstandingPaise === 0 ? "paid" : "open";
      remaining -= applied;
      await entry.save({ session });
    }

    party.paidPaise += amountPaise;
    party.outstandingPaise -= amountPaise;
    party.status = party.outstandingPaise === 0 ? "closed" : "open";
    await party.save({ session });
    await AuditLog.create([{ userId: creatorId, action: "created", recordType: "PartyPayment", recordId: payment._id.toString(), updatedData: payment.toObject(), reason: "Party payment recorded" }], { session });

    return { success: true, payment, party, remaining: party.outstandingPaise };
  });
}

async function recalculatePartyAllocations(partyId: mongoose.Types.ObjectId, session: mongoose.ClientSession) {
  const party = await Party.findById(partyId).session(session);
  if (!party) throw new AppError("Party not found.", 404);

  const entries = await DailyExpense.find({ partyId, deletedAt: { $exists: false } }).sort({ dateKey: 1, createdAt: 1 }).session(session);
  for (const entry of entries) {
    entry.paidPaise = 0;
    entry.advanceAppliedPaise = 0;
    const advanceApplications = await PartyTransaction.find({ partyId, sourceType: "advance_applied", sourceId: entry._id.toString(), reversedAt: { $exists: false } }).session(session);
    entry.advanceAppliedPaise = advanceApplications.reduce((sum, transaction) => sum + transaction.amountPaise, 0);
    entry.paidPaise = entry.advanceAppliedPaise;
    entry.outstandingPaise = Math.max(0, entry.amountPaise - entry.advanceAppliedPaise);
  }

  const payments = await PartyPayment.find({ partyId, reversedAt: { $exists: false } }).sort({ paymentDate: 1, createdAt: 1 }).session(session);
  for (const payment of payments) {
    let remainingPaid = payment.amountPaise;
    const selectedEntry = payment.expenseId
      ? entries.find(entry => entry._id.toString() === payment.expenseId?.toString())
      : undefined;
    const targets = selectedEntry ? [selectedEntry] : entries;
    for (const entry of targets) {
      if (remainingPaid <= 0) break;
      const applied = Math.min(entry.outstandingPaise, remainingPaid);
      entry.paidPaise += applied;
      entry.outstandingPaise -= applied;
      remainingPaid -= applied;
    }
  }
  for (const entry of entries) {
    entry.status = entry.outstandingPaise === 0 ? "paid" : "open";
    await entry.save({ session });
  }

  const transactions = await PartyTransaction.find({ partyId, reversedAt: { $exists: false } }).session(session);
  const outstanding = transactions.reduce((sum, transaction) => {
    if (transaction.type === "debit") return sum + transaction.amountPaise;
    if (transaction.sourceType === "payment" || transaction.sourceType === "advance_applied") return sum - transaction.amountPaise;
    return sum;
  }, 0);
  const paid = transactions.filter(transaction => transaction.sourceType === "payment").reduce((sum, transaction) => sum + transaction.amountPaise, 0);
  party.outstandingPaise = Math.max(0, outstanding);
  party.paidPaise = paid;
  const advances = await PartyAdvance.find({ partyId, reversedAt: { $exists: false }, remainingPaise: { $gt: 0 } }).session(session);
  party.advancePaise = advances.reduce((sum, advance) => sum + advance.remainingPaise, 0);
  party.status = party.outstandingPaise === 0 ? "closed" : "open";
  await party.save({ session });
  return party;
}

export async function updateExpense(expenseId: string, input: ExpenseInput, userId: string) {
  if (!mongoose.Types.ObjectId.isValid(expenseId)) throw new AppError("Invalid expense.", 400);
  const amountPaise = Math.round(input.amount * 100);
  if (!Number.isInteger(amountPaise) || amountPaise < 1) throw new AppError("Amount must be greater than zero.", 400);

  return withMongoTransaction(async session => {
    const creatorId = await resolveCreatorId(userId);
    let expense = await DailyExpense.findById(expenseId).session(session);
    if (!expense || expense.deletedAt) throw new AppError("Expense not found.", 404);
    if (expense.partyId) {
      await recalculatePartyAllocations(expense.partyId, session);
      const refreshedExpense = await DailyExpense.findById(expenseId).session(session);
      if (!refreshedExpense || refreshedExpense.deletedAt) throw new AppError("Expense not found.", 404);
      expense = refreshedExpense;
    }
    if (expense.paidPaise > expense.advanceAppliedPaise) throw new AppError("A party-linked expense with payments cannot be edited. Reverse the payment first.", 409);
    const previous = expense.toObject();
    const oldPartyId = expense.partyId;

    let party = expense.partyId ? await Party.findById(expense.partyId).session(session) : null;
    if (expense.partyId) {
      await releaseAdvanceApplications(expense.partyId, expenseId, session);
      await PartyTransaction.updateMany({ sourceType: "expense", sourceId: expenseId, reversedAt: { $exists: false } }, { $set: { reversedAt: new Date(), reversalReason: "Expense edited" } }, { session });
    }

    const shouldLinkParty = input.category === "party_outstanding" || input.category === "party_credit_purchase";
    if (shouldLinkParty && input.partyName?.trim()) {
      const normalizedName = normalizeName(input.partyName);
      party = await Party.findOne({ normalizedName }).session(session);
      if (!party) {
        const [created] = await Party.create([{ name: input.partyName.trim(), normalizedName, contactNumber: input.partyContact?.trim() || "", openingBalancePaise: 0, outstandingPaise: 0, paidPaise: 0, status: "open", createdBy: creatorId }], { session });
        party = created;
      }
    } else if (!shouldLinkParty) {
      party = null;
    }

    expense.dateKey = input.dateKey;
    expense.category = input.category;
    expense.amountPaise = amountPaise;
    expense.description = input.description?.trim() || "";
    expense.partyId = party?._id;
    expense.partyName = party?.name || "";
    expense.paymentMethod = input.paymentMethod || "cash";
    expense.employeeName = input.employeeName?.trim() || "";
    expense.referenceNumber = input.referenceNumber?.trim() || "";
    let editedAdvanceApplied = 0;
    const editedAdvanceApplications: { advanceId: mongoose.Types.ObjectId; amountPaise: number }[] = [];
    if (party && input.category === "party_credit_purchase" && input.applyAdvance) {
      let needed = amountPaise;
      const advances = await PartyAdvance.find({ partyId: party._id, remainingPaise: { $gt: 0 }, status: "available", reversedAt: { $exists: false } }).sort({ paymentDate: 1, createdAt: 1 }).session(session);
      for (const advance of advances) {
        if (needed <= 0) break;
        const applied = Math.min(advance.remainingPaise, needed);
        advance.usedPaise += applied;
        advance.remainingPaise -= applied;
        advance.status = advance.remainingPaise === 0 ? "used" : "available";
        await advance.save({ session });
        needed -= applied;
        editedAdvanceApplied += applied;
        editedAdvanceApplications.push({ advanceId: advance._id, amountPaise: applied });
      }
    }
    expense.paidPaise = editedAdvanceApplied;
    expense.advanceAppliedPaise = editedAdvanceApplied;
    expense.outstandingPaise = party ? Math.max(0, amountPaise - editedAdvanceApplied) : 0;
    expense.status = party ? "open" : "closed";
    await expense.save({ session });

    if (party) {
      await PartyTransaction.create([{ partyId: party._id, partyName: party.name, type: "debit", amountPaise, dateKey: input.dateKey, transactionDate: new Date(input.dateKey), sourceType: "expense", sourceId: expenseId, description: input.description?.trim() || "", referenceNumber: input.referenceNumber?.trim() || "", createdBy: creatorId }], { session });
      if (editedAdvanceApplications.length > 0) {
        await PartyTransaction.create(editedAdvanceApplications.map(application => ({
          partyId: party._id,
          partyName: party.name,
          type: "credit",
          amountPaise: application.amountPaise,
          dateKey: input.dateKey,
          transactionDate: new Date(input.dateKey),
          sourceType: "advance_applied",
          sourceId: expenseId,
          advanceId: application.advanceId,
          description: "Available party advance applied",
          createdBy: creatorId,
        })), { session, ordered: true });
      }
      await recalculatePartyAllocations(party._id, session);
    }
    if (oldPartyId && (!party || oldPartyId.toString() !== party._id.toString())) {
      await recalculatePartyAllocations(oldPartyId, session);
    }

    await AuditLog.create([{ userId: creatorId, action: "updated", recordType: "DailyExpense", recordId: expenseId, previousData: previous, updatedData: expense.toObject(), reason: "Financial expense edited" }], { session });
    return { success: true, expense };
  });
}

export async function deleteExpense(expenseId: string, userId: string, reason: string) {
  if (!mongoose.Types.ObjectId.isValid(expenseId)) throw new AppError("Invalid expense.", 400);
  return withMongoTransaction(async session => {
    const creatorId = await resolveCreatorId(userId);
    let expense = await DailyExpense.findById(expenseId).session(session);
    if (!expense || expense.deletedAt) throw new AppError("Expense not found.", 404);
    if (expense.partyId) {
      await recalculatePartyAllocations(expense.partyId, session);
      const refreshedExpense = await DailyExpense.findById(expenseId).session(session);
      if (!refreshedExpense || refreshedExpense.deletedAt) throw new AppError("Expense not found.", 404);
      expense = refreshedExpense;
    }
    if (expense.paidPaise > expense.advanceAppliedPaise) throw new AppError("Cannot delete a party expense with payments. Reverse the payments first.", 409);
    const previous = expense.toObject();
    expense.deletedAt = new Date();
    expense.reversedAt = new Date();
    await expense.save({ session });
    if (expense.partyId) {
      await releaseAdvanceApplications(expense.partyId, expenseId, session);
      await PartyTransaction.updateMany({ sourceType: "expense", sourceId: expenseId, reversedAt: { $exists: false } }, { $set: { reversedAt: new Date(), reversalReason: reason } }, { session });
      await recalculatePartyAllocations(expense.partyId, session);
    }
    await AuditLog.create([{ userId: creatorId, action: "deleted", recordType: "DailyExpense", recordId: expenseId, previousData: previous, reason: reason || "Expense deleted" }], { session });
    return { success: true };
  });
}

export async function reversePartyAdvance(advanceId: string, userId: string, reason: string) {
  if (!mongoose.Types.ObjectId.isValid(advanceId)) throw new AppError("Invalid advance.", 400);
  return withMongoTransaction(async session => {
    const creatorId = await resolveCreatorId(userId);
    const advance = await PartyAdvance.findById(advanceId).session(session);
    if (!advance || advance.reversedAt) throw new AppError("Advance not found or already reversed.", 404);
    if (advance.usedPaise > 0) throw new AppError("Cannot reverse an advance that has already been applied. Reverse related credit purchases first.", 409);
    const previous = advance.toObject();
    advance.reversedAt = new Date();
    advance.reversalReason = reason;
    advance.status = "reversed";
    advance.remainingPaise = 0;
    await advance.save({ session });
    await PartyTransaction.updateMany({ sourceType: "advance", sourceId: advanceId }, { $set: { reversedAt: new Date(), reversalReason: reason } }, { session });
    const party = await Party.findById(advance.partyId).session(session);
    if (party) {
      const available = await PartyAdvance.find({ partyId: party._id, reversedAt: { $exists: false }, remainingPaise: { $gt: 0 } }).session(session);
      party.advancePaise = available.reduce((sum, item) => sum + item.remainingPaise, 0);
      await party.save({ session });
    }
    await AuditLog.create([{ userId: creatorId, action: "reversed", recordType: "PartyAdvance", recordId: advanceId, previousData: previous, reason: reason || "Advance reversed" }], { session });
    return { success: true };
  });
}

export async function reversePartyPayment(paymentId: string, userId: string, reason: string) {
  if (!mongoose.Types.ObjectId.isValid(paymentId)) throw new AppError("Invalid payment.", 400);
  return withMongoTransaction(async session => {
    const creatorId = await resolveCreatorId(userId);
    const payment = await PartyPayment.findById(paymentId).session(session);
    if (!payment || payment.reversedAt) throw new AppError("Payment not found or already reversed.", 404);
    const previous = payment.toObject();
    payment.reversedAt = new Date();
    payment.reversalReason = reason;
    await payment.save({ session });
    await PartyTransaction.updateMany({ sourceType: "payment", sourceId: paymentId }, { $set: { reversedAt: new Date(), reversalReason: reason } }, { session });
    await recalculatePartyAllocations(payment.partyId, session);
    await AuditLog.create([{ userId: creatorId, action: "reversed", recordType: "PartyPayment", recordId: paymentId, previousData: previous, reason: reason || "Payment reversed" }], { session });
    return { success: true };
  });
}
