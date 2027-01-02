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
  const profitLoss = await getProfitLossReport(from, to);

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
    const profitLossRows = [
      ["Calculation status", profitLoss.status],
      ["Calculation method", "Moving weighted-average inventory cost"],
      ["Valuation start date", profitLoss.openingInventory?.dateKey ?? "Not set"],
      ["Fuel sales", (profitLoss.fuelRevenuePaise / 100).toFixed(2)],
      ["Indian Oil commission income", (profitLoss.commissionIncomePaise / 100).toFixed(2)],
      ["Cost of fuel sold", profitLoss.fuelCostOfSalesPaise === null ? "Not calculated" : (profitLoss.fuelCostOfSalesPaise / 100).toFixed(2)],
      ["Inventory losses", profitLoss.inventoryLossPaise === null ? "Not calculated" : (profitLoss.inventoryLossPaise / 100).toFixed(2)],
      ["Operating expenses", (profitLoss.operatingExpensesPaise / 100).toFixed(2)],
      ["Salary paid", (profitLoss.salaryPaidPaise / 100).toFixed(2)],
      ["Advances excluded from expenses", (profitLoss.advancesExcludedPaise / 100).toFixed(2)],
      ["Fuel purchases added to inventory", (profitLoss.fuelPurchasesPaise / 100).toFixed(2)],
      ["Indian Oil supplier payments (cashflow only)", (profitLoss.supplierPaymentsPaise / 100).toFixed(2)],
      ["Net profit / loss", profitLoss.netProfitPaise === null ? "Not calculated" : (profitLoss.netProfitPaise / 100).toFixed(2)],
      ["Status detail", profitLoss.message],
    ];
    const fuelProfitRows = (["MS", "HSD"] as const).map(fuelType => {
      const line = profitLoss.sales[fuelType];
      return [
        fuelType,
        line.openingStockLitres?.toFixed(3) ?? "Not calculated",
        line.openingStockValuePaise === null ? "Not calculated" : (line.openingStockValuePaise / 100).toFixed(2),
        line.litres.toFixed(3),
        (line.revenuePaise / 100).toFixed(2),
        line.costOfSalesPaise === null ? "Not calculated" : (line.costOfSalesPaise / 100).toFixed(2),
        line.closingStockLitres?.toFixed(3) ?? "Not calculated",
        line.closingStockValuePaise === null ? "Not calculated" : (line.closingStockValuePaise / 100).toFixed(2),
      ];
    });
    const profitFuelPurchaseRows = profitLoss.fuelPurchaseRecords.map(purchase => [
      purchase.dateKey, purchase.fuelType, purchase.supplierName, purchase.litres.toFixed(3),
      (purchase.buyingPricePaise / 100).toFixed(2), (purchase.totalCostPaise / 100).toFixed(2),
      purchase.invoiceNumber, purchase.remarks,
    ]);
    const commissionRows = profitLoss.commissionRecords.map(entry => [
      entry.dateKey, (entry.amountPaise / 100).toFixed(2), entry.paymentMode, entry.referenceNumber, entry.remarks,
    ]);
    const supplierPaymentRows = profitLoss.supplierPaymentRecords.map(entry => [
      entry.dateKey, (entry.amountPaise / 100).toFixed(2), entry.paymentMode, entry.referenceNumber, entry.remarks,
    ]);
    const salaryPaymentRows = profitLoss.salaryRecords.map(salary => [
      salary.dateKey, salary.month, salary.employeeName, (salary.paidAmountPaise / 100).toFixed(2),
      salary.paymentMethod, salary.remarks,
    ]);
    const inventoryCountRows = profitLoss.stockCountRecords.map(count => [
      count.dateKey, count.fuelType, count.physicalLitres.toFixed(3), count.varianceLitres.toFixed(3), count.reason,
    ]);
    const excludedAdvanceRows = profitLoss.advanceRecords.map(expense => [
      expense.dateKey, expense.category, expense.employeeName || expense.partyName || "",
      (expense.amountPaise / 100).toFixed(2), expense.paymentMethod, expense.description,
    ]);
    const csvRows = [
      ...csvSection("Summary", ["Metric", "Value"], [
        ["Fuel sales", (totals.sales / 100).toFixed(2)],
        ["Cash collection", (totals.cash / 100).toFixed(2)],
        ["Online collection", (totals.online / 100).toFixed(2)],
        ["Cash deposits", (cashDeposits / 100).toFixed(2)],
        ["Online deposits", (onlineDeposits / 100).toFixed(2)],
        ["Salary paid", (salaryPaid / 100).toFixed(2)],
        ["All daily expense entries", (expenseTotal / 100).toFixed(2)],
        ["Party balance due", (partyOutstanding / 100).toFixed(2)],
        ["Party payments", (partyPaymentsTotal / 100).toFixed(2)],
        ["Available party advances", (partyAdvancesTotal / 100).toFixed(2)],
      ]),
      ...csvSection("Profit and Loss", ["Metric", "Value"], profitLossRows),
      ...csvSection("Profit and Loss by Fuel", ["Fuel","Opening litres","Opening value","Sold litres","Sales","Cost of sales","Closing litres","Closing value"], fuelProfitRows),
      ...csvSection("Fuel Purchase Invoices", ["Date","Fuel","Supplier","Litres","Buying rate","Invoice total","Invoice number","Remarks"], profitFuelPurchaseRows),
      ...csvSection("Indian Oil Commission Credits", ["Date","Amount","Method","Reference","Remarks"], commissionRows),
      ...csvSection("Salary Payments", ["Payment date","Salary month","Employee","Paid","Method","Remarks"], salaryPaymentRows),
      ...csvSection("Fuel Stock Adjustments", ["Date","Fuel","Physical litres","Variance litres","Reason"], inventoryCountRows),
      ...csvSection("Indian Oil Supplier Payments - Cashflow Only", ["Date","Amount","Method","Reference","Remarks"], supplierPaymentRows),
      ...csvSection("Advances Excluded From Profit and Loss", ["Date","Category","Employee or Party","Amount","Method","Description"], excludedAdvanceRows),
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
  const profitLossSummaryRows = [
    ["Calculation status", profitLoss.status],
    ["Method", "Moving weighted-average inventory cost"],
    ["Opening inventory date", profitLoss.openingInventory?.dateKey ?? "Not set"],
    ["Fuel sales", rupees(profitLoss.fuelRevenuePaise)],
    ["Indian Oil commission income", rupees(profitLoss.commissionIncomePaise)],
    ["Cost of fuel sold", profitLoss.fuelCostOfSalesPaise === null ? "Not calculated" : rupees(profitLoss.fuelCostOfSalesPaise)],
    ["Inventory losses", profitLoss.inventoryLossPaise === null ? "Not calculated" : rupees(profitLoss.inventoryLossPaise)],
    ["Operating expenses", rupees(profitLoss.operatingExpensesPaise)],
    ["Salary paid", rupees(profitLoss.salaryPaidPaise)],
    ["Advances excluded", rupees(profitLoss.advancesExcludedPaise)],
    ["Fuel purchases added to inventory", rupees(profitLoss.fuelPurchasesPaise)],
    ["Indian Oil supplier payments (cashflow only)", rupees(profitLoss.supplierPaymentsPaise)],
    ["Net profit / loss", profitLoss.netProfitPaise === null ? "Not calculated" : rupees(profitLoss.netProfitPaise)],
  ].map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`).join("");
  const profitFuelRows = (["MS", "HSD"] as const).map(fuelType => {
    const fuel = profitLoss.sales[fuelType];
    return `<tr><td>${fuelType === "MS" ? "Petrol" : "Diesel"}</td><td>${fuel.openingStockLitres?.toFixed(3) ?? "Not calculated"} L</td><td>${fuel.openingStockValuePaise === null ? "Not calculated" : rupees(fuel.openingStockValuePaise)}</td><td>${fuel.litres.toFixed(3)} L</td><td>${rupees(fuel.revenuePaise)}</td><td>${fuel.costOfSalesPaise === null ? "Not calculated" : rupees(fuel.costOfSalesPaise)}</td><td>${fuel.closingStockLitres?.toFixed(3) ?? "Not calculated"} L</td><td>${fuel.closingStockValuePaise === null ? "Not calculated" : rupees(fuel.closingStockValuePaise)}</td></tr>`;
  }).join("");
  const profitPurchaseRows = profitLoss.fuelPurchaseRecords.map(purchase =>
    `<tr><td>${escapeHtml(purchase.dateKey)}</td><td>${escapeHtml(purchase.fuelType)}</td><td>${escapeHtml(purchase.supplierName)}</td><td>${purchase.litres.toFixed(3)}</td><td>${rupees(purchase.buyingPricePaise)}</td><td>${rupees(purchase.totalCostPaise)}</td><td>${escapeHtml(purchase.invoiceNumber || "-")}</td><td>${escapeHtml(purchase.remarks || "-")}</td></tr>`,
  ).join("");
  const commissionRows = profitLoss.commissionRecords.map(entry =>
    `<tr><td>${escapeHtml(entry.dateKey)}</td><td>${rupees(entry.amountPaise)}</td><td>${escapeHtml(entry.paymentMode)}</td><td>${escapeHtml(entry.referenceNumber || "-")}</td><td>${escapeHtml(entry.remarks || "-")}</td></tr>`,
  ).join("");
  const profitSalaryRows = profitLoss.salaryRecords.map(salary =>
    `<tr><td>${escapeHtml(salary.dateKey)}</td><td>${escapeHtml(salary.month)}</td><td>${escapeHtml(salary.employeeName)}</td><td>${rupees(salary.paidAmountPaise)}</td><td>${escapeHtml(salary.paymentMethod)}</td><td>${escapeHtml(salary.remarks || "-")}</td></tr>`,
  ).join("");
  const supplierPaymentRows = profitLoss.supplierPaymentRecords.map(payment =>
    `<tr><td>${escapeHtml(payment.dateKey)}</td><td>${rupees(payment.amountPaise)}</td><td>${escapeHtml(payment.paymentMode)}</td><td>${escapeHtml(payment.referenceNumber || "-")}</td><td>${escapeHtml(payment.remarks || "-")}</td></tr>`,
  ).join("");
  const stockCountRows = profitLoss.stockCountRecords.map(count =>
    `<tr><td>${escapeHtml(count.dateKey)}</td><td>${escapeHtml(count.fuelType)}</td><td>${count.physicalLitres.toFixed(3)}</td><td>${count.varianceLitres.toFixed(3)}</td><td>${escapeHtml(count.reason)}</td></tr>`,
  ).join("");
  const excludedAdvanceRows = profitLoss.advanceRecords.map(expense =>
    `<tr><td>${escapeHtml(expense.dateKey)}</td><td>${escapeHtml(expense.category)}</td><td>${escapeHtml(expense.employeeName || expense.partyName || "-")}</td><td>${rupees(expense.amountPaise)}</td><td>${escapeHtml(expense.description || "-")}</td></tr>`,
  ).join("");
  const inventoryIssueRows = profitLoss.inventoryIssues.map(issue =>
    `<li>${escapeHtml(issue.dateKey)} · ${escapeHtml(issue.fuelType)}: ${escapeHtml(issue.message)}${issue.litres === undefined ? "" : ` (${issue.litres.toFixed(3)} L)`}</li>`,
  ).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Samrudhi KSK Report</title><style>
    body{font-family:Arial,sans-serif;color:#17212b;padding:24px}h1{color:#003b71;margin-bottom:4px}.range{color:#64748b;margin:0 0 20px}
    .summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px}.card{border:1px solid #dce6ef;border-radius:8px;padding:12px}.card p{margin:0;color:#64748b;font-size:12px}.card strong{display:block;margin-top:6px}.note{background:#f1f5f9;padding:12px;border-radius:8px;font-size:12px;line-height:1.5}.issues{color:#92400e}
    table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #dce6ef;padding:8px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#eaf2f8}
  </style></head><body><h1>Samrudhi KSK</h1><p class="range">Report: ${escapeHtml(from || "Start")} to ${escapeHtml(to || "End")}</p>
    <h2>Profit and Loss</h2><p class="note">${escapeHtml(profitLoss.message)} Net result uses fuel sales + Indian Oil commissions − cost of fuel sold − inventory losses − operating expenses − salary paid. Fuel invoice purchases enter inventory; supplier payments, deposits, and pump-account funding are not counted twice.</p>
    <table><thead><tr><th>Metric</th><th>Amount / status</th></tr></thead><tbody>${profitLossSummaryRows}</tbody></table>
    <h3>Profit and Loss by Fuel</h3><table><thead><tr><th>Fuel</th><th>Opening stock</th><th>Opening value</th><th>Sold</th><th>Sales</th><th>Cost of sales</th><th>Closing stock</th><th>Closing value</th></tr></thead><tbody>${profitFuelRows}</tbody></table>
    ${inventoryIssueRows ? `<h3>Inventory costing issues</h3><ul class="issues">${inventoryIssueRows}</ul>` : ""}
    <h3>Fuel Purchase Invoices · Inventory Additions</h3><table><thead><tr><th>Date</th><th>Fuel</th><th>Supplier</th><th>Litres</th><th>Rate / L</th><th>Total</th><th>Invoice</th><th>Details</th></tr></thead><tbody>${profitPurchaseRows}</tbody></table>
    <h3>Indian Oil Commission Credits</h3><table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Details</th></tr></thead><tbody>${commissionRows}</tbody></table>
    <h3>Salary Payments</h3><table><thead><tr><th>Date</th><th>Month</th><th>Employee</th><th>Paid</th><th>Method</th><th>Details</th></tr></thead><tbody>${profitSalaryRows}</tbody></table>
    <h3>Fuel Stock Adjustments</h3><table><thead><tr><th>Date</th><th>Fuel</th><th>Physical litres</th><th>Variance litres</th><th>Reason</th></tr></thead><tbody>${stockCountRows}</tbody></table>
    <h3>Indian Oil Supplier Payments · Cashflow Only</h3><table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Details</th></tr></thead><tbody>${supplierPaymentRows}</tbody></table>
    <h3>Advances Excluded From Profit and Loss</h3><table><thead><tr><th>Date</th><th>Category</th><th>Employee / Party</th><th>Amount</th><th>Description</th></tr></thead><tbody>${excludedAdvanceRows}</tbody></table>
    <div class="summary"><div class="card"><p>Daily records</p><strong>${records.length}</strong></div><div class="card"><p>Fuel sales</p><strong>${rupees(totals.sales)}</strong></div><div class="card"><p>Cash collection</p><strong>${rupees(totals.cash)}</strong></div><div class="card"><p>Online collection</p><strong>${rupees(totals.online)}</strong></div><div class="card"><p>Cash deposits</p><strong>${rupees(cashDeposits)}</strong></div><div class="card"><p>Online deposits</p><strong>${rupees(onlineDeposits)}</strong></div><div class="card"><p>Salary paid</p><strong>${rupees(salaryPaid)}</strong></div><div class="card"><p>Cash salary</p><strong>${rupees(salaries.filter(s => s.paymentMethod === "cash").reduce((sum,s) => sum+s.paidAmountPaise,0))}</strong></div><div class="card"><p>Online salary</p><strong>${rupees(salaries.filter(s => s.paymentMethod === "online").reduce((sum,s) => sum+s.paidAmountPaise,0))}</strong></div><div class="card"><p>All daily expense entries</p><strong>${rupees(expenseTotal)}</strong></div><div class="card"><p>Party balance due</p><strong>${rupees(partyOutstanding)}</strong></div><div class="card"><p>Party payments</p><strong>${rupees(partyPaymentsTotal)}</strong></div><div class="card"><p>Available advances</p><strong>${rupees(partyAdvancesTotal)}</strong></div></div>
    <table><thead><tr><th>Date</th><th>MS litres</th><th>HSD litres</th><th>Fuel sales</th><th>Cash</th><th>Online</th><th>Counter closing</th><th>Bank deposit</th><th>Counter after deposit</th><th>Salary paid</th><th>Cash salary</th><th>Online salary</th><th>Counter after salary</th></tr></thead><tbody>${rows}</tbody></table>
    <h2>Expense Records</h2><table><thead><tr><th>Date</th><th>Category</th><th>Party / Employee</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status</th></tr></thead><tbody>${expenseRows}</tbody></table>
    <h2>Party Balances</h2><table><thead><tr><th>Party</th><th>Total credit</th><th>Paid</th><th>Balance due</th><th>Available advance</th><th>Status</th></tr></thead><tbody>${partyRows}</tbody></table>
    <h2>Party Payments</h2><table><thead><tr><th>Date</th><th>Party</th><th>Amount</th><th>Method</th><th>Reference</th></tr></thead><tbody>${paymentRows}</tbody></table>
    <h2>Party Advances</h2><table><thead><tr><th>Date</th><th>Party</th><th>Advance</th><th>Used</th><th>Available</th><th>Method</th><th>Status</th></tr></thead><tbody>${advanceRows}</tbody></table>
    <script>window.onload=function(){window.print()}<\\/script></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
