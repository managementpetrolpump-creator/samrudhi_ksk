import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import SalaryRecord from "@/server/models/SalaryRecord";
import DailyExpense from "@/server/models/DailyExpense";
import Party from "@/server/models/Party";
import PartyPayment from "@/server/models/PartyPayment";
import PartyAdvance from "@/server/models/PartyAdvance";
import { getPartyCreditTotals } from "@/server/services/expenses";
import { getProfitLossReport } from "@/server/services/profit-loss";
import { reportSummarySchema } from "@/features/reports/schemas/report";

function salaryDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
}

export async function GET(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  const match: Record<string, unknown> = {};
  if (from || to) match.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  const records = await DailyRecord.find(match).sort({ dateKey: 1 }).lean();
  const deposits = await BankDeposit.find(match).lean();
  const salaryRecords = await SalaryRecord.find({
    ...(from || to ? {
      paymentDate: {
        ...(from ? { $gte: new Date(`${from}T00:00:00+05:30`) } : {}),
        ...(to ? { $lte: new Date(`${to}T23:59:59+05:30`) } : {}),
      },
    } : {}),
  }).lean();
  const recordsWithDeposits = records.map(record => {
    const bankDepositPaise = deposits
      .filter(deposit => deposit.dateKey === record.dateKey && deposit.source === "cash")
      .reduce((sum, deposit) => sum + deposit.amountPaise, 0);
    const daySalaries = salaryRecords.filter(salary => salaryDateKey(salary.paymentDate) === record.dateKey);
    const salaryCashPaise = daySalaries.filter(salary => salary.paymentMethod === "cash").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
    const salaryOnlinePaise = daySalaries.filter(salary => salary.paymentMethod === "online").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
    const salaryPaidPaise = salaryCashPaise + salaryOnlinePaise;
    const counterAfterDepositPaise = record.closingCounterCashPaise - bankDepositPaise;
    return {
      ...record,
      bankDepositPaise,
      counterAfterDepositPaise,
      salaryPaidPaise,
      salaryCashPaise,
      salaryOnlinePaise,
      counterAfterSalaryPaise: counterAfterDepositPaise - salaryCashPaise,
    };
  });
  const recordTotals = records.reduce((totals, record) => ({
    totalFuelSalesPaise: totals.totalFuelSalesPaise + record.totalFuelSalesPaise,
    cashCollectionPaise: totals.cashCollectionPaise + record.cashCollectionPaise,
    onlineCollectionPaise: totals.onlineCollectionPaise + record.onlineCollectionPaise,
  }), { totalFuelSalesPaise: 0, cashCollectionPaise: 0, onlineCollectionPaise: 0 });
  const cashDepositsPaise = deposits
    .filter(deposit => deposit.source === "cash")
    .reduce((total, deposit) => total + deposit.amountPaise, 0);
  const onlineDepositsPaise = deposits
    .filter(deposit => deposit.source === "online")
    .reduce((total, deposit) => total + deposit.amountPaise, 0);
  const salaryPaidPaise = salaryRecords.reduce((total, salary) => total + salary.paidAmountPaise, 0);
  const salaryCashPaidPaise = salaryRecords.filter(salary => salary.paymentMethod === "cash").reduce((total, salary) => total + salary.paidAmountPaise, 0);
  const salaryOnlinePaidPaise = salaryRecords.filter(salary => salary.paymentMethod === "online").reduce((total, salary) => total + salary.paidAmountPaise, 0);
  const expenseMatch: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (from || to) expenseMatch.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  const paymentMatch: Record<string, unknown> = { reversedAt: { $exists: false } };
  const advanceMatch: Record<string, unknown> = { reversedAt: { $exists: false } };
  if (from || to) {
    paymentMatch.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    advanceMatch.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  }
  const [expenses, parties, partyPayments, partyAdvances, partyCreditTotals] = await Promise.all([
    DailyExpense.find(expenseMatch).sort({ dateKey: 1, createdAt: 1 }).lean(),
    Party.find({}).sort({ name: 1 }).lean(),
    PartyPayment.find(paymentMatch).sort({ paymentDate: 1, createdAt: 1 }).lean(),
    PartyAdvance.find(advanceMatch).sort({ paymentDate: 1, createdAt: 1 }).lean(),
    getPartyCreditTotals(),
  ]);
  const dailyExpensesPaise = expenses.reduce((sum, expense) => sum + expense.amountPaise, 0);
  const partyOutstandingPaise = parties.reduce((sum, party) => sum + party.outstandingPaise, 0);
  const partyPaymentsPaise = partyPayments.reduce((sum, payment) => sum + payment.amountPaise, 0);
  const partyAdvancesPaise = partyAdvances.reduce((sum, advance) => sum + advance.remainingPaise, 0);
  const pendingPartyPayments = parties.filter(party => party.status === "open" && party.outstandingPaise > 0).length;
  const settledTransactions = parties.filter(party => party.status === "closed").length;
  const profitLoss = await getProfitLossReport(from, to);

  const summary = reportSummarySchema.parse({
    count: records.length,
    totalFuelSales: recordTotals.totalFuelSalesPaise / 100,
    cashCollection: recordTotals.cashCollectionPaise / 100,
    onlineCollection: recordTotals.onlineCollectionPaise / 100,
    cashDeposits: cashDepositsPaise / 100,
    onlineDeposits: onlineDepositsPaise / 100,
    salaryPaid: salaryPaidPaise / 100,
    salaryCashPaid: salaryCashPaidPaise / 100,
    salaryOnlinePaid: salaryOnlinePaidPaise / 100,
    dailyExpenses: dailyExpensesPaise / 100,
    partyOutstanding: partyOutstandingPaise / 100,
    partyPayments: partyPaymentsPaise / 100,
    partyAdvances: partyAdvancesPaise / 100,
    pendingPartyPayments,
    settledTransactions,
    records: recordsWithDeposits,
    expenseRecords: expenses.map(expense => ({
      _id: expense._id.toString(),
      dateKey: expense.dateKey,
      category: expense.category,
      description: expense.description,
      amountPaise: expense.amountPaise,
      partyName: expense.partyName,
      employeeName: expense.employeeName,
      paymentMethod: expense.paymentMethod,
      referenceNumber: expense.referenceNumber,
      status: expense.status,
    })),
    partyPaymentRecords: partyPayments.map(payment => ({
      _id: payment._id.toString(),
      partyName: payment.partyName,
      amountPaise: payment.amountPaise,
      paymentDate: payment.paymentDate.toISOString(),
      method: payment.method,
      referenceNumber: payment.referenceNumber,
      remarks: payment.remarks,
    })),
    partyAdvanceRecords: partyAdvances.map(advance => ({
      _id: advance._id.toString(),
      partyName: advance.partyName,
      amountPaise: advance.amountPaise,
      usedPaise: advance.usedPaise,
      remainingPaise: advance.remainingPaise,
      paymentDate: advance.paymentDate.toISOString(),
      method: advance.method,
      referenceNumber: advance.referenceNumber,
      status: advance.status,
    })),
    partyBalances: parties.map(party => ({
      _id: party._id.toString(),
      name: party.name,
      totalCreditPaise: partyCreditTotals.get(party._id.toString()) || 0,
      paidPaise: party.paidPaise,
      outstandingPaise: party.outstandingPaise,
      advancePaise: party.advancePaise,
      status: party.status,
    })),
    profitLoss,
  });
  return NextResponse.json(summary);
}
