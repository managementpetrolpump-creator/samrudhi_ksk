import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import SalaryRecord from "@/server/models/SalaryRecord";

function salaryDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
}

export async function GET(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();

  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  const format = request.nextUrl.searchParams.get("format") === "pdf" ? "pdf" : "excel";
  const match: Record<string, unknown> = {};
  if (from || to) match.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };

  const records = await DailyRecord.find(match).sort({ dateKey: 1 }).lean();
  const deposits = await BankDeposit.find(match).lean();
  const salaries = await SalaryRecord.find({
    ...(from || to ? {
      paymentDate: {
        ...(from ? { $gte: new Date(`${from}T00:00:00+05:30`) } : {}),
        ...(to ? { $lte: new Date(`${to}T23:59:59+05:30`) } : {}),
      },
    } : {}),
  }).lean();
  const cashDeposits = deposits.filter(deposit => deposit.source === "cash").reduce((sum, deposit) => sum + deposit.amountPaise, 0);
  const onlineDeposits = deposits.filter(deposit => deposit.source === "online").reduce((sum, deposit) => sum + deposit.amountPaise, 0);
  const totals = records.reduce((sum, record) => ({
    sales: sum.sales + record.totalFuelSalesPaise,
    cash: sum.cash + record.cashCollectionPaise,
    online: sum.online + record.onlineCollectionPaise,
  }), { sales: 0, cash: 0, online: 0 });
  const salaryPaid = salaries.reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
  const salaryCashPaid = salaries.filter(salary => salary.paymentMethod === "cash").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
  const salaryOnlinePaid = salaries.filter(salary => salary.paymentMethod === "online").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);

  if (format === "excel") {
    const header = ["Date","MS litres","HSD litres","MS sales","HSD sales","Total fuel sales","Cash collection","Online collection","Counter closing","Bank deposit","Counter after deposit","Salary paid","Cash salary","Online salary","Counter after salary"];
    const rows = records.map(record => {
      const bankDepositPaise = deposits.filter(deposit => deposit.dateKey === record.dateKey && deposit.source === "cash").reduce((sum, deposit) => sum + deposit.amountPaise, 0);
      const daySalaries = salaries.filter(salary => salaryDateKey(salary.paymentDate) === record.dateKey);
      const salaryCashPaise = daySalaries.filter(salary => salary.paymentMethod === "cash").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
      const salaryOnlinePaise = daySalaries.filter(salary => salary.paymentMethod === "online").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
      const counterAfterDepositPaise = record.closingCounterCashPaise - bankDepositPaise;
      return [
        record.dateKey,
        record.readings.MS.litresSold,
        record.readings.HSD.litresSold,
        (record.readings.MS.totalSalesPaise / 100).toFixed(2),
        (record.readings.HSD.totalSalesPaise / 100).toFixed(2),
        (record.totalFuelSalesPaise / 100).toFixed(2),
        (record.cashCollectionPaise / 100).toFixed(2),
        (record.onlineCollectionPaise / 100).toFixed(2),
        (record.closingCounterCashPaise / 100).toFixed(2),
        (bankDepositPaise / 100).toFixed(2),
        (counterAfterDepositPaise / 100).toFixed(2),
        ((salaryCashPaise + salaryOnlinePaise) / 100).toFixed(2),
        (salaryCashPaise / 100).toFixed(2),
        (salaryOnlinePaise / 100).toFixed(2),
        ((counterAfterDepositPaise - salaryCashPaise) / 100).toFixed(2),
      ];
    });
    const csv = [header, ...rows].map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    return new NextResponse("\ufeff" + csv, {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": `attachment; filename="samrudhi-report-${from || "all"}-to-${to || "all"}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const rows = records.map(record => {
    const bankDepositPaise = deposits.filter(deposit => deposit.dateKey === record.dateKey && deposit.source === "cash").reduce((sum, deposit) => sum + deposit.amountPaise, 0);
    const daySalaries = salaries.filter(salary => salaryDateKey(salary.paymentDate) === record.dateKey);
    const salaryCashPaise = daySalaries.filter(salary => salary.paymentMethod === "cash").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
    const salaryOnlinePaise = daySalaries.filter(salary => salary.paymentMethod === "online").reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
    const counterAfterDepositPaise = record.closingCounterCashPaise - bankDepositPaise;
    return `<tr><td>${record.dateKey}</td><td>${record.readings.MS.litresSold.toFixed(2)}</td><td>${record.readings.HSD.litresSold.toFixed(2)}</td><td>${rupees(record.totalFuelSalesPaise)}</td><td>${rupees(record.cashCollectionPaise)}</td><td>${rupees(record.onlineCollectionPaise)}</td><td>${rupees(record.closingCounterCashPaise)}</td><td>${rupees(bankDepositPaise)}</td><td>${rupees(counterAfterDepositPaise)}</td><td>${rupees(salaryCashPaise + salaryOnlinePaise)}</td><td>${rupees(salaryCashPaise)}</td><td>${rupees(salaryOnlinePaise)}</td><td>${rupees(counterAfterDepositPaise - salaryCashPaise)}</td></tr>`;
  }).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Samrudhi KSK Report</title><style>
    body{font-family:Arial,sans-serif;color:#17212b;padding:24px}h1{color:#07552f;margin-bottom:4px}.range{color:#64748b;margin:0 0 20px}
    .summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px}.card{border:1px solid #dbe5df;border-radius:8px;padding:12px}.card p{margin:0;color:#64748b;font-size:12px}.card strong{display:block;margin-top:6px}
    table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #dbe5df;padding:8px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#eef6f1}
  </style></head><body><h1>Samrudhi KSK</h1><p class="range">Report: ${from || "Start"} to ${to || "End"}</p>
    <div class="summary"><div class="card"><p>Records</p><strong>${records.length}</strong></div><div class="card"><p>Fuel sales</p><strong>${rupees(totals.sales)}</strong></div><div class="card"><p>Cash collection</p><strong>${rupees(totals.cash)}</strong></div><div class="card"><p>Online collection</p><strong>${rupees(totals.online)}</strong></div><div class="card"><p>Cash deposits</p><strong>${rupees(cashDeposits)}</strong></div><div class="card"><p>Online deposits</p><strong>${rupees(onlineDeposits)}</strong></div><div class="card"><p>Salary paid</p><strong>${rupees(salaryPaid)}</strong></div><div class="card"><p>Cash salary</p><strong>${rupees(salaryCashPaid)}</strong></div><div class="card"><p>Online salary</p><strong>${rupees(salaryOnlinePaid)}</strong></div></div>
    <table><thead><tr><th>Date</th><th>MS litres</th><th>HSD litres</th><th>Fuel sales</th><th>Cash</th><th>Online</th><th>Counter closing</th><th>Bank deposit</th><th>Counter after deposit</th><th>Salary paid</th><th>Cash salary</th><th>Online salary</th><th>Counter after salary</th></tr></thead><tbody>${rows}</tbody></table>
    <script>window.onload=function(){window.print()}<\\/script></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
