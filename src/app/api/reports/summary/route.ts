import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import { reportSummarySchema } from "@/features/reports/schemas/report";

export async function GET(request: NextRequest) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  await connectDB();
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  const match: Record<string, unknown> = {};
  if (from || to) match.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  const records = await DailyRecord.find(match).sort({ dateKey: 1 }).lean();
  const deposits = await BankDeposit.find(match).lean();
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

  const summary = reportSummarySchema.parse({
    count: records.length,
    totalFuelSales: recordTotals.totalFuelSalesPaise / 100,
    cashCollection: recordTotals.cashCollectionPaise / 100,
    onlineCollection: recordTotals.onlineCollectionPaise / 100,
    cashDeposits: cashDepositsPaise / 100,
    onlineDeposits: onlineDepositsPaise / 100,
    records,
  });
  return NextResponse.json(summary);
}
