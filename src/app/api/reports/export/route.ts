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
import { escapeHtml } from "@/lib/escape-html";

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
  const expenseTotal = expenses.reduce((sum, expense) => sum + expense.amountPaise, 0);
  const partyOutstanding = parties.reduce((sum, party) => sum + party.outstandingPaise, 0);
  const partyPaymentsTotal = partyPayments.reduce((sum, payment) => sum + payment.amountPaise, 0);
  const partyAdvancesTotal = partyAdvances.reduce((sum, advance) => sum + advance.remainingPaise, 0);

  if (format === "excel") {
    const csvSection = (title: string, header: string[], rows: unknown[][]) => [
      [title],
      header,
      ...rows,
      [],
    ];
    const csvEscape = (value: unknown) => `"${String(value).replace(/"/g, '""')}"`;
    const dailyHeader = ["Date","MS litres","HSD litres","MS sales","HSD sales","Total fuel sales","Cash collection","Online collection","Counter closing","Bank deposit","Counter after deposit","Salary paid","Cash salary","Online salary","Counter after salary"];
    const dailyRows = records.map(record => {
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
    const expenseRows = expenses.map(expense => [
      expense.dateKey,
      expense.category,
      expense.partyName || expense.employeeName || "",
      (expense.amountPaise / 100).toFixed(2),
      expense.paymentMethod,
      expense.referenceNumber || "",
      expense.status,
      expense.description || "",
    ]);
    const partyRows = parties.map(party => [
      party.name,
      ((partyCreditTotals.get(party._id.toString()) || 0) / 100).toFixed(2),
      (party.paidPaise / 100).toFixed(2),
      (party.outstandingPaise / 100).toFixed(2),
      (party.advancePaise / 100).toFixed(2),
      party.status,
    ]);
    const paymentRows = partyPayments.map(payment => [
      payment.dateKey,
      payment.partyName,
      (payment.amountPaise / 100).toFixed(2),
      payment.method,
      payment.referenceNumber || "",
      payment.remarks || "",
    ]);
    const advanceRows = partyAdvances.map(advance => [
      advance.dateKey,
      advance.partyName,
      (advance.amountPaise / 100).toFixed(2),
      (advance.usedPaise / 100).toFixed(2),
      (advance.remainingPaise / 100).toFixed(2),
      advance.method,
      advance.status,
    ]);
    const csvRows = [
      ...csvSection("Summary", ["Metric", "Value"], [
        ["Fuel sales", (totals.sales / 100).toFixed(2)],
        ["Cash collection", (totals.cash / 100).toFixed(2)],
        ["Online collection", (totals.online / 100).toFixed(2)],
        ["Cash deposits", (cashDeposits / 100).toFixed(2)],
        ["Online deposits", (onlineDeposits / 100).toFixed(2)],
        ["Salary paid", (salaryPaid / 100).toFixed(2)],
        ["Daily expenses", (expenseTotal / 100).toFixed(2)],
        ["Party balance due", (partyOutstanding / 100).toFixed(2)],
        ["Party payments", (partyPaymentsTotal / 100).toFixed(2)],
        ["Available party advances", (partyAdvancesTotal / 100).toFixed(2)],
      ]),
      ...csvSection("Daily Fuel Records", dailyHeader, dailyRows),
      ...csvSection("Expense Records", ["Date","Category","Party / Employee","Amount","Method","Reference","Status","Description"], expenseRows),
      ...csvSection("Party Balances", ["Party","Total credit","Paid","Balance due","Available advance","Status"], partyRows),
      ...csvSection("Party Payments", ["Date","Party","Amount","Method","Reference","Remarks"], paymentRows),
      ...csvSection("Party Advances", ["Date","Party","Advance","Used","Available","Method","Status"], advanceRows),
    ];
    const csv = csvRows.map(row => row.map(csvEscape).join(",")).join("\r\n");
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
    return `<tr><td>${escapeHtml(record.dateKey)}</td><td>${record.readings.MS.litresSold.toFixed(2)}</td><td>${record.readings.HSD.litresSold.toFixed(2)}</td><td>${rupees(record.totalFuelSalesPaise)}</td><td>${rupees(record.cashCollectionPaise)}</td><td>${rupees(record.onlineCollectionPaise)}</td><td>${rupees(record.closingCounterCashPaise)}</td><td>${rupees(bankDepositPaise)}</td><td>${rupees(counterAfterDepositPaise)}</td><td>${rupees(salaryCashPaise + salaryOnlinePaise)}</td><td>${rupees(salaryCashPaise)}</td><td>${rupees(salaryOnlinePaise)}</td><td>${rupees(counterAfterDepositPaise - salaryCashPaise)}</td></tr>`;
  }).join("");
  const expenseRows = expenses.map(expense => `<tr><td>${escapeHtml(expense.dateKey)}</td><td>${escapeHtml(expense.category)}</td><td>${escapeHtml(expense.partyName || expense.employeeName || "-")}</td><td>${rupees(expense.amountPaise)}</td><td>${escapeHtml(expense.paymentMethod)}</td><td>${escapeHtml(expense.referenceNumber || "-")}</td><td>${escapeHtml(expense.status)}</td></tr>`).join("");
  const partyRows = parties.map(party => `<tr><td>${escapeHtml(party.name)}</td><td>${rupees(partyCreditTotals.get(party._id.toString()) || 0)}</td><td>${rupees(party.paidPaise)}</td><td>${rupees(party.outstandingPaise)}</td><td>${rupees(party.advancePaise)}</td><td>${escapeHtml(party.status)}</td></tr>`).join("");
  const paymentRows = partyPayments.map(payment => `<tr><td>${escapeHtml(payment.dateKey)}</td><td>${escapeHtml(payment.partyName)}</td><td>${rupees(payment.amountPaise)}</td><td>${escapeHtml(payment.method)}</td><td>${escapeHtml(payment.referenceNumber || "-")}</td></tr>`).join("");
  const advanceRows = partyAdvances.map(advance => `<tr><td>${escapeHtml(advance.dateKey)}</td><td>${escapeHtml(advance.partyName)}</td><td>${rupees(advance.amountPaise)}</td><td>${rupees(advance.usedPaise)}</td><td>${rupees(advance.remainingPaise)}</td><td>${escapeHtml(advance.method)}</td><td>${escapeHtml(advance.status)}</td></tr>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Samrudhi KSK Report</title><style>
    body{font-family:Arial,sans-serif;color:#17212b;padding:24px}h1{color:#07552f;margin-bottom:4px}.range{color:#64748b;margin:0 0 20px}
    .summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px}.card{border:1px solid #dbe5df;border-radius:8px;padding:12px}.card p{margin:0;color:#64748b;font-size:12px}.card strong{display:block;margin-top:6px}
    table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #dbe5df;padding:8px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#eef6f1}
  </style></head><body><h1>Samrudhi KSK</h1><p class="range">Report: ${escapeHtml(from || "Start")} to ${escapeHtml(to || "End")}</p>
    <div class="summary"><div class="card"><p>Daily records</p><strong>${records.length}</strong></div><div class="card"><p>Fuel sales</p><strong>${rupees(totals.sales)}</strong></div><div class="card"><p>Cash collection</p><strong>${rupees(totals.cash)}</strong></div><div class="card"><p>Online collection</p><strong>${rupees(totals.online)}</strong></div><div class="card"><p>Cash deposits</p><strong>${rupees(cashDeposits)}</strong></div><div class="card"><p>Online deposits</p><strong>${rupees(onlineDeposits)}</strong></div><div class="card"><p>Salary paid</p><strong>${rupees(salaryPaid)}</strong></div><div class="card"><p>Cash salary</p><strong>${rupees(salaries.filter(s => s.paymentMethod === "cash").reduce((sum,s) => sum+s.paidAmountPaise,0))}</strong></div><div class="card"><p>Online salary</p><strong>${rupees(salaries.filter(s => s.paymentMethod === "online").reduce((sum,s) => sum+s.paidAmountPaise,0))}</strong></div><div class="card"><p>Daily expenses</p><strong>${rupees(expenseTotal)}</strong></div><div class="card"><p>Party balance due</p><strong>${rupees(partyOutstanding)}</strong></div><div class="card"><p>Party payments</p><strong>${rupees(partyPaymentsTotal)}</strong></div><div class="card"><p>Available advances</p><strong>${rupees(partyAdvancesTotal)}</strong></div></div>
    <table><thead><tr><th>Date</th><th>MS litres</th><th>HSD litres</th><th>Fuel sales</th><th>Cash</th><th>Online</th><th>Counter closing</th><th>Bank deposit</th><th>Counter after deposit</th><th>Salary paid</th><th>Cash salary</th><th>Online salary</th><th>Counter after salary</th></tr></thead><tbody>${rows}</tbody></table>
    <h2>Expense Records</h2><table><thead><tr><th>Date</th><th>Category</th><th>Party / Employee</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status</th></tr></thead><tbody>${expenseRows}</tbody></table>
    <h2>Party Balances</h2><table><thead><tr><th>Party</th><th>Total credit</th><th>Paid</th><th>Balance due</th><th>Available advance</th><th>Status</th></tr></thead><tbody>${partyRows}</tbody></table>
    <h2>Party Payments</h2><table><thead><tr><th>Date</th><th>Party</th><th>Amount</th><th>Method</th><th>Reference</th></tr></thead><tbody>${paymentRows}</tbody></table>
    <h2>Party Advances</h2><table><thead><tr><th>Date</th><th>Party</th><th>Advance</th><th>Used</th><th>Available</th><th>Method</th><th>Status</th></tr></thead><tbody>${advanceRows}</tbody></table>
    <script>window.onload=function(){window.print()}<\\/script></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
