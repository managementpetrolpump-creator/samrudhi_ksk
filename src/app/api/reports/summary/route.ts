import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import SalaryRecord from "@/server/models/SalaryRecord";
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
    records: recordsWithDeposits,
  });
  return NextResponse.json(summary);
}
