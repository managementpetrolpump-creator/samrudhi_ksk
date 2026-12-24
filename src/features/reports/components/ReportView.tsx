"use client";

import { useState } from "react";
import { reportSummarySchema, type ReportSummary } from "@/features/reports/schemas/report";

export default function ReportView() {
  const today = new Date().toISOString().slice(0, 10);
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
    {data && <>
      <div aria-live="polite" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[["Records", String(data.count)], ["Fuel sales", rupees(data.totalFuelSales)], ["Cash collection", rupees(data.cashCollection)], ["Online collection", rupees(data.onlineCollection)], ["Cash deposits", rupees(data.cashDeposits)], ["Online deposits", rupees(data.onlineDeposits)], ["Salary paid", rupees(data.salaryPaid)], ["Cash salary", rupees(data.salaryCashPaid)], ["Online salary", rupees(data.salaryOnlinePaid)]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-xl font-bold">{value}</p></div>)}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={downloadExcel} className="rounded-lg bg-[#07864a] px-4 py-2 text-sm font-bold text-white">Download Excel</button>
        <button type="button" onClick={downloadPdf} className="rounded-lg border border-[#07864a] px-4 py-2 text-sm font-bold text-[#07552f]">Download PDF</button>
      </div>
      <div className="table-shell mt-5 overflow-x-auto">
        <table><thead><tr><th>Date</th><th>MS litres</th><th>HSD litres</th><th>Fuel sales</th><th>Cash</th><th>Online</th><th>Counter closing</th><th>Bank deposit</th><th>Counter after deposit</th><th>Salary paid</th><th>Cash salary</th><th>Online salary</th><th>Counter after salary</th></tr></thead><tbody>
          {data.records.map(record => <tr key={record.dateKey}><td>{record.dateKey}</td><td>{record.readings.MS.litresSold.toFixed(2)}</td><td>{record.readings.HSD.litresSold.toFixed(2)}</td><td>{rupees(record.totalFuelSalesPaise / 100)}</td><td>{rupees(record.cashCollectionPaise / 100)}</td><td>{rupees(record.onlineCollectionPaise / 100)}</td><td>{rupees(record.closingCounterCashPaise / 100)}</td><td>{rupees(record.bankDepositPaise / 100)}</td><td>{rupees(record.counterAfterDepositPaise / 100)}</td><td>{rupees(record.salaryPaidPaise / 100)}</td><td>{rupees(record.salaryCashPaise / 100)}</td><td>{rupees(record.salaryOnlinePaise / 100)}</td><td>{rupees(record.counterAfterSalaryPaise / 100)}</td></tr>)}
        </tbody></table>
      </div>
    </>}
  </div>;
}
