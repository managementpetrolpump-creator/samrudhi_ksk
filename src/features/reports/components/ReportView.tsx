"use client";

import { useState } from "react";
import { reportSummarySchema, type ReportSummary } from "@/features/reports/schemas/report";
import FuelInventoryOpeningForm from "@/features/reports/components/FuelInventoryOpeningForm";

export default function ReportView() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<ReportSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    setError("");
    if (from > to) {
      setError("The start date must be on or before the end date.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/reports/summary?from=${from}&to=${to}`);
      const result: unknown = await response.json();
      if (!response.ok) {
        const message = typeof result === "object" && result !== null && "message" in result
          ? String(result.message)
          : "Unable to load report.";
        throw new Error(message);
      }
      const parsed = reportSummarySchema.safeParse(result);
      if (!parsed.success) throw new Error("The report response was invalid.");
      setData(parsed.data);
    } catch (loadError) {
      setData(null);
      setError(loadError instanceof Error ? loadError.message : "Unable to load report.");
    } finally {
      setLoading(false);
    }
  }

  const rupees = (value: number) => new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(value);

  const categoryLabels: Record<string, string> = {
    food_tea: "Food / Tea",
    lunch: "Lunch",
    advance: "Advance",
    staff_advance: "Staff Advance",
    transport: "Transport",
    maintenance: "Maintenance",
    electricity: "Electricity",
    miscellaneous: "Miscellaneous",
    party_outstanding: "Party Outstanding",
    party_credit_purchase: "Party Credit Purchase",
  };
  const profitLoss = data?.profitLoss;

  function downloadExcel() {
    if (!data) return;
    const link = document.createElement("a");
    link.href = `/api/reports/export?format=excel&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    link.download = `samrudhi-report-${from}-to-${to}.csv`;
    link.click();
  }

  function downloadPdf() {
    if (!data) return;
    window.open(`/api/reports/export?format=pdf&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, "_blank", "width=1000,height=800");
  }

  return <div className="rounded-xl border bg-white p-5">
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="text-sm">From<input type="date" value={from} max={to} onChange={event => setFrom(event.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
      <label className="text-sm">To<input type="date" value={to} min={from} max={today} onChange={event => setTo(event.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
      <button type="button" onClick={load} disabled={loading} className="self-end rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-60">{loading ? "Generating..." : "Generate report"}</button>
    </div>
    {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    <div className="mt-5">
      <FuelInventoryOpeningForm onSaved={() => void load()} />
    </div>
    {data && <>
      {profitLoss && <section className="app-card mt-5 space-y-5 p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Profit &amp; Loss</h2>
          <p className="mt-1 text-sm text-slate-500">
            Net result = fuel sales + Indian Oil commission − cost of fuel sold − inventory losses − operating expenses − salary paid.
          </p>
        </div>
        <div role="status" className={`rounded-lg border p-3 text-sm ${profitLoss.status === "ready" ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
          {profitLoss.message}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Fuel sales", rupees(profitLoss.fuelRevenuePaise / 100)],
            ["Indian Oil commission", rupees(profitLoss.commissionIncomePaise / 100)],
            ["Cost of fuel sold", profitLoss.fuelCostOfSalesPaise === null ? "Not available" : rupees(profitLoss.fuelCostOfSalesPaise / 100)],
            ["Inventory loss", profitLoss.inventoryLossPaise === null ? "Not available" : rupees(profitLoss.inventoryLossPaise / 100)],
            ["Operating expenses", rupees(profitLoss.operatingExpensesPaise / 100)],
            ["Salary paid", rupees(profitLoss.salaryPaidPaise / 100)],
            ["Advances excluded", rupees(profitLoss.advancesExcludedPaise / 100)],
            ["Fuel purchases (inventory)", rupees(profitLoss.fuelPurchasesPaise / 100)],
            ["IOCL supplier payments (cashflow)", rupees(profitLoss.supplierPaymentsPaise / 100)],
            ["Net profit / loss", profitLoss.netProfitPaise === null ? "Not calculated" : rupees(profitLoss.netProfitPaise / 100)],
          ].map(([label, value]) => (
            <div key={label} className={`rounded-lg p-4 ${label === "Net profit / loss" && profitLoss.netProfitPaise !== null ? profitLoss.netProfitPaise < 0 ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800" : "bg-slate-50 text-slate-800"}`}>
              <p className="text-sm opacity-75">{label}</p>
              <p className="mt-1 text-lg font-bold">{value}</p>
            </div>
          ))}
        </div>
        <p className="text-xs leading-5 text-slate-500">
          Fuel purchases increase inventory; their cost is counted when that fuel is sold. Supplier payments, deposits, party settlements, and pump-account money-in are cash movements and are not counted again as profit or expense. Staff advances are shown separately, not treated as expenses.
        </p>
        <div className="table-shell overflow-x-auto">
          <table>
            <thead><tr><th>Fuel</th><th>Opening stock</th><th>Sold</th><th>Sales</th><th>Cost of sales</th><th>Closing stock</th></tr></thead>
            <tbody>
              {(["MS", "HSD"] as const).map((fuelType) => {
                const fuel = profitLoss.sales[fuelType];
                return <tr key={fuelType}>
                  <td>{fuelType === "MS" ? "Petrol" : "Diesel"}</td>
                  <td>{fuel.openingStockLitres === null ? "—" : `${fuel.openingStockLitres.toFixed(3)} L · ${rupees((fuel.openingStockValuePaise ?? 0) / 100)}`}</td>
                  <td>{fuel.litres.toFixed(3)} L</td>
                  <td>{rupees(fuel.revenuePaise / 100)}</td>
                  <td>{fuel.costOfSalesPaise === null ? "—" : rupees(fuel.costOfSalesPaise / 100)}</td>
                  <td>{fuel.closingStockLitres === null ? "—" : `${fuel.closingStockLitres.toFixed(3)} L · ${rupees((fuel.closingStockValuePaise ?? 0) / 100)}`}</td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        {profitLoss.inventoryIssues.length > 0 && <ul className="list-disc space-y-1 rounded-lg bg-amber-50 p-4 pl-8 text-sm text-amber-900">
          {profitLoss.inventoryIssues.map((issue, index) => <li key={`${issue.fuelType}-${issue.dateKey}-${index}`}>{issue.dateKey} · {issue.fuelType}: {issue.message}{issue.litres === undefined ? "" : ` (${issue.litres.toFixed(3)} L)`}</li>)}
        </ul>}
      </section>}
      {profitLoss && <>
        <section className="app-card mt-5 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Fuel Purchases</h2><p className="mt-1 text-xs text-slate-500">Deliveries added to inventory during this report period; purchase cost is not deducted until fuel is sold.</p></div>
          <div className="table-shell border-0 rounded-none overflow-x-auto">
            <table><thead><tr><th>Date</th><th>Fuel</th><th>Supplier</th><th>Litres</th><th>Rate / L</th><th>Invoice total</th><th>Invoice</th><th>Details</th></tr></thead><tbody>
              {profitLoss.fuelPurchaseRecords.map(purchase => <tr key={purchase._id}><td>{purchase.dateKey}</td><td>{purchase.fuelType}</td><td>{purchase.supplierName}</td><td>{purchase.litres.toFixed(3)}</td><td>{rupees(purchase.buyingPricePaise / 100)}</td><td>{rupees(purchase.totalCostPaise / 100)}</td><td>{purchase.invoiceNumber || "—"}</td><td>{purchase.remarks || "—"}</td></tr>)}
            </tbody></table>
          </div>
          {profitLoss.fuelPurchaseRecords.length === 0 && <p className="p-5 text-sm text-slate-400">No fuel purchases in this date range.</p>}
        </section>
        <section className="app-card mt-5 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Indian Oil Commission Credits</h2><p className="mt-1 text-xs text-slate-500">Commission credits are included as income; supplier payments are not.</p></div>
          <div className="table-shell border-0 rounded-none overflow-x-auto">
            <table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Details</th></tr></thead><tbody>
              {profitLoss.commissionRecords.map(entry => <tr key={entry._id}><td>{entry.dateKey}</td><td>{rupees(entry.amountPaise / 100)}</td><td>{entry.paymentMode}</td><td>{entry.referenceNumber || "—"}</td><td>{entry.remarks || "—"}</td></tr>)}
            </tbody></table>
          </div>
          {profitLoss.commissionRecords.length === 0 && <p className="p-5 text-sm text-slate-400">No commission credits in this date range.</p>}
        </section>
        <section className="app-card mt-5 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Salary Payments</h2><p className="mt-1 text-xs text-slate-500">Wages are included on their payment dates.</p></div>
          <div className="table-shell border-0 rounded-none overflow-x-auto">
            <table><thead><tr><th>Payment date</th><th>Salary month</th><th>Employee</th><th>Paid</th><th>Method</th><th>Details</th></tr></thead><tbody>
              {profitLoss.salaryRecords.map(salary => <tr key={salary._id}><td>{salary.dateKey}</td><td>{salary.month}</td><td>{salary.employeeName}</td><td>{rupees(salary.paidAmountPaise / 100)}</td><td>{salary.paymentMethod}</td><td>{salary.remarks || "—"}</td></tr>)}
            </tbody></table>
          </div>
          {profitLoss.salaryRecords.length === 0 && <p className="p-5 text-sm text-slate-400">No salary payments in this date range.</p>}
        </section>
        <section className="app-card mt-5 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Supplier Payments · Cashflow Only</h2><p className="mt-1 text-xs text-slate-500">Shown for reconciliation, not deducted again because fuel invoices are already included in inventory costing.</p></div>
          <div className="table-shell border-0 rounded-none overflow-x-auto">
            <table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Details</th></tr></thead><tbody>
              {profitLoss.supplierPaymentRecords.map(entry => <tr key={entry._id}><td>{entry.dateKey}</td><td>{rupees(entry.amountPaise / 100)}</td><td>{entry.paymentMode}</td><td>{entry.referenceNumber || "—"}</td><td>{entry.remarks || "—"}</td></tr>)}
            </tbody></table>
          </div>
          {profitLoss.supplierPaymentRecords.length === 0 && <p className="p-5 text-sm text-slate-400">No supplier payments in this date range.</p>}
        </section>
        {profitLoss.stockCountRecords.length > 0 && <section className="app-card mt-5 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Fuel Stock Adjustments</h2><p className="mt-1 text-xs text-slate-500">Negative inventory variances are valued at the moving average and included as inventory losses.</p></div>
          <div className="table-shell border-0 rounded-none overflow-x-auto">
            <table><thead><tr><th>Date</th><th>Fuel</th><th>Physical litres</th><th>Variance litres</th><th>Reason</th></tr></thead><tbody>
              {profitLoss.stockCountRecords.map(count => <tr key={count._id}><td>{count.dateKey}</td><td>{count.fuelType}</td><td>{count.physicalLitres.toFixed(3)}</td><td>{count.varianceLitres.toFixed(3)}</td><td>{count.reason}</td></tr>)}
            </tbody></table>
          </div>
        </section>}
      </>}
      <div aria-live="polite" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[["Daily records", String(data.count)], ["Fuel sales", rupees(data.totalFuelSales)], ["Cash collection", rupees(data.cashCollection)], ["Online collection", rupees(data.onlineCollection)], ["Cash deposits", rupees(data.cashDeposits)], ["Online deposits", rupees(data.onlineDeposits)], ["Salary paid", rupees(data.salaryPaid)], ["Cash salary", rupees(data.salaryCashPaid)], ["Online salary", rupees(data.salaryOnlinePaid)],         ["Daily expense entries", rupees(data.dailyExpenses || 0)], ["Party balance due", rupees(data.partyOutstanding || 0)], ["Party payments", rupees(data.partyPayments || 0)], ["Available party advances", rupees(data.partyAdvances || 0)], ["Parties with balance due", String(data.pendingPartyPayments || 0)], ["Paid / closed parties", String(data.settledTransactions || 0)]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-xl font-bold">{value}</p></div>)}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={downloadExcel} className="rounded-lg bg-[#f36f21] px-4 py-2 text-sm font-bold text-white hover:bg-[#d95d19]">Download Excel</button>
        <button type="button" onClick={downloadPdf} className="rounded-lg border border-[#003b71] px-4 py-2 text-sm font-bold text-[#003b71] hover:bg-[#eaf2f8]">Download PDF</button>
      </div>
      <div className="table-shell mt-5 overflow-x-auto">
        <table><thead><tr><th>Date</th><th>MS litres</th><th>HSD litres</th><th>Fuel sales</th><th>Cash</th><th>Online</th><th>Counter closing</th><th>Bank deposit</th><th>Counter after deposit</th><th>Salary paid</th><th>Cash salary</th><th>Online salary</th><th>Counter after salary</th></tr></thead><tbody>
          {data.records.map(record => <tr key={record.dateKey}><td>{record.dateKey}</td><td>{record.readings.MS.litresSold.toFixed(2)}</td><td>{record.readings.HSD.litresSold.toFixed(2)}</td><td>{rupees(record.totalFuelSalesPaise / 100)}</td><td>{rupees(record.cashCollectionPaise / 100)}</td><td>{rupees(record.onlineCollectionPaise / 100)}</td><td>{rupees(record.closingCounterCashPaise / 100)}</td><td>{rupees(record.bankDepositPaise / 100)}</td><td>{rupees(record.counterAfterDepositPaise / 100)}</td><td>{rupees(record.salaryPaidPaise / 100)}</td><td>{rupees(record.salaryCashPaise / 100)}</td><td>{rupees(record.salaryOnlinePaise / 100)}</td><td>{rupees(record.counterAfterSalaryPaise / 100)}</td></tr>)}
        </tbody></table>
      </div>

      <section className="app-card mt-5 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Expense Records</h2><p className="mt-1 text-xs text-slate-400">{data.expenseRecords.length} records in the selected date range. Staff and party advances are listed but excluded from profit/loss until recorded as actual expenses.</p></div>
        <div className="table-shell border-0 rounded-none">
          <table><thead><tr><th>Date</th><th>Category</th><th>Party / Employee</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status</th></tr></thead><tbody>
            {data.expenseRecords.map(expense => <tr key={expense._id}><td>{expense.dateKey}</td><td>{categoryLabels[expense.category] || expense.category}</td><td>{expense.partyName || expense.employeeName || "-"}</td><td className="font-bold">{rupees(expense.amountPaise / 100)}</td><td className="capitalize">{expense.paymentMethod}</td><td>{expense.referenceNumber || "-"}</td><td>{expense.status}</td></tr>)}
          </tbody></table>
        </div>
        {data.expenseRecords.length === 0 && <p className="p-6 text-center text-sm text-slate-400">No expense records in this date range.</p>}
      </section>

      <section className="app-card mt-5 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Party Balances</h2><p className="mt-1 text-xs text-slate-400">Current balances across all parties</p></div>
        <div className="table-shell border-0 rounded-none">
          <table><thead><tr><th>Party</th><th>Total credit</th><th>Paid</th><th>Balance due</th><th>Available advance</th><th>Status</th></tr></thead><tbody>
            {data.partyBalances.map(party => <tr key={party._id}><td className="font-bold">{party.name}</td><td>{rupees(party.totalCreditPaise / 100)}</td><td>{rupees(party.paidPaise / 100)}</td><td className="font-bold text-red-700">{rupees(party.outstandingPaise / 100)}</td><td>{rupees(party.advancePaise / 100)}</td><td>{party.status === "closed" ? "Paid / Closed" : party.paidPaise > 0 ? "Partially paid" : "Payment due"}</td></tr>)}
          </tbody></table>
        </div>
      </section>

      <section className="app-card mt-5 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Party Payment History</h2><p className="mt-1 text-xs text-slate-400">{data.partyPaymentRecords.length} payments in the selected date range</p></div>
        <div className="table-shell border-0 rounded-none">
          <table><thead><tr><th>Date</th><th>Party</th><th>Amount</th><th>Method</th><th>Reference</th><th>Remarks</th></tr></thead><tbody>
            {data.partyPaymentRecords.map(payment => <tr key={payment._id}><td>{payment.paymentDate.slice(0, 10)}</td><td className="font-bold">{payment.partyName}</td><td>{rupees(payment.amountPaise / 100)}</td><td className="capitalize">{payment.method}</td><td>{payment.referenceNumber || "-"}</td><td>{payment.remarks || "-"}</td></tr>)}
          </tbody></table>
        </div>
        {data.partyPaymentRecords.length === 0 && <p className="p-6 text-center text-sm text-slate-400">No party payments in this date range.</p>}
      </section>

      <section className="app-card mt-5 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-800">Party Advance History</h2><p className="mt-1 text-xs text-slate-400">{data.partyAdvanceRecords.length} advances in the selected date range</p></div>
        <div className="table-shell border-0 rounded-none">
          <table><thead><tr><th>Date</th><th>Party</th><th>Advance</th><th>Used</th><th>Available</th><th>Method</th><th>Status</th></tr></thead><tbody>
            {data.partyAdvanceRecords.map(advance => <tr key={advance._id}><td>{advance.paymentDate.slice(0, 10)}</td><td className="font-bold">{advance.partyName}</td><td>{rupees(advance.amountPaise / 100)}</td><td>{rupees(advance.usedPaise / 100)}</td><td>{rupees(advance.remainingPaise / 100)}</td><td className="capitalize">{advance.method}</td><td>{advance.status}</td></tr>)}
          </tbody></table>
        </div>
        {data.partyAdvanceRecords.length === 0 && <p className="p-6 text-center text-sm text-slate-400">No party advances in this date range.</p>}
      </section>
    </>}
  </div>;
}
