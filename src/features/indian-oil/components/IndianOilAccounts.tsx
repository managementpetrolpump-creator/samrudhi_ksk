"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import type {
  IndianOilEntryType,
  IndianOilPaymentMode,
  IndianOilSummary,
} from "@/features/indian-oil/schemas/transaction";

type IndianOilTransaction = {
  _id: string;
  entryType: IndianOilEntryType;
  dateKey: string;
  amountPaise: number;
  paymentMode: IndianOilPaymentMode;
  referenceNumber: string;
  remarks: string;
  reversedAt?: string;
  reversalReason?: string;
};

type TransactionResponse = {
  transactions: IndianOilTransaction[];
  total: number;
  page: number;
  pages: number;
  summary: IndianOilSummary;
  summaryMonth: string;
};

const paymentModes: IndianOilPaymentMode[] = ["NEFT", "RTGS", "Bank Transfer", "UPI", "Other"];

function newIdempotencyKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function displayDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-");
  return `${day}-${month}-${year}`;
}

function displayMonth(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone: "blue" | "green" | "orange" | "purple" | "teal" }) {
  const tones = {
    blue: "bg-blue-100 text-blue-700",
    green: "bg-green-100 text-green-700",
    orange: "bg-orange-100 text-orange-700",
    purple: "bg-purple-100 text-purple-700",
    teal: "bg-teal-100 text-teal-700",
  };
  return (
    <section className="app-card p-4">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className={`mt-3 inline-flex rounded-lg px-3 py-2 text-lg font-black ${tones[tone]}`}>{value}</p>
    </section>
  );
}

export default function IndianOilAccounts() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [entryType, setEntryType] = useState<IndianOilEntryType>("payment");
  const [dateKey, setDateKey] = useState(today);
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<IndianOilPaymentMode>("NEFT");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState<IndianOilTransaction | null>(null);

  const [filterType, setFilterType] = useState<"all" | IndianOilEntryType>("all");
  const [filterDate, setFilterDate] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState<TransactionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reversingId, setReversingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const submitLock = useRef(false);
  const idempotencyKey = useRef("");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), type: filterType });
    if (filterDate) params.set("date", filterDate);
    if (filterMonth) params.set("month", filterMonth);
    void fetch(`/api/indian-oil/transactions?${params}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load Indian Oil entries.");
        setResult(data as TransactionResponse);
        setError("");
      })
      .catch(loadError => {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load Indian Oil entries.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filterDate, filterMonth, filterType, page, refreshKey]);

  function resetForm() {
    setEditing(null);
    setEntryType("payment");
    setDateKey(today);
    setAmount("");
    setPaymentMode("NEFT");
    setReferenceNumber("");
    setRemarks("");
    setReason("");
    idempotencyKey.current = "";
  }

  function editEntry(transaction: IndianOilTransaction) {
    setEditing(transaction);
    setEntryType(transaction.entryType);
    setDateKey(transaction.dateKey);
    setAmount((transaction.amountPaise / 100).toFixed(2));
    setPaymentMode(transaction.paymentMode);
    setReferenceNumber(transaction.referenceNumber || "");
    setRemarks(transaction.remarks || "");
    setReason("");
    setMessage("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setMessage("");
    setError("");
    if (!editing && !idempotencyKey.current) idempotencyKey.current = newIdempotencyKey();

    try {
      const body = {
        dateKey,
        amount: Number(amount),
        paymentMode,
        referenceNumber,
        remarks,
        ...(editing ? { reason } : { entryType }),
      };
      const response = await fetch(
        editing ? `/api/indian-oil/transactions/${editing._id}` : "/api/indian-oil/transactions",
        {
          method: editing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            ...(!editing ? { "Idempotency-Key": idempotencyKey.current } : {}),
          },
          body: JSON.stringify(body),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save Indian Oil entry.");
      setMessage(editing
        ? "Indian Oil entry updated and audited."
        : data.duplicate
          ? "This entry was already saved."
          : {
            payment: "Indian Oil payment recorded.",
            commission: "Indian Oil commission credit recorded separately.",
            log_charge: "Log charge recorded separately.",
            emi: "EMI recorded separately.",
          }[entryType]);
      resetForm();
      setLoading(true);
      setRefreshKey(value => value + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save Indian Oil entry.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  async function reverseEntry(transaction: IndianOilTransaction) {
    const reason = window.prompt("Reason for reversing this Indian Oil entry (required):");
    if (!reason?.trim()) return;
    setReversingId(transaction._id);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/indian-oil/transactions/${transaction._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to reverse Indian Oil entry.");
      setMessage("Entry reversed and excluded from totals. The audit history was retained.");
      setLoading(true);
      setRefreshKey(value => value + 1);
    } catch (reverseError) {
      setError(reverseError instanceof Error ? reverseError.message : "Unable to reverse Indian Oil entry.");
    } finally {
      setReversingId("");
    }
  }

  const summary = result?.summary;
  const monthLabel = result ? displayMonth(result.summaryMonth) : "Selected month";
  const entryTypeLabels: Record<IndianOilEntryType, string> = {
    payment: "Payment to Indian Oil",
    commission: "Commission credit",
    log_charge: "Log charge",
    emi: "EMI",
  };
  const dateLabels: Record<IndianOilEntryType, string> = {
    payment: "Payment Date",
    commission: "Commission Date",
    log_charge: "Log Charge Date",
    emi: "EMI Date",
  };
  const amountLabels: Record<IndianOilEntryType, string> = {
    payment: "Amount Paid (₹)",
    commission: "Commission Received (₹)",
    log_charge: "Log Charge (₹)",
    emi: "EMI Amount (₹)",
  };

  return (
    <section id="indian-oil-account" className="mt-8 scroll-mt-24 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Indian Oil Account Entry</h2>
        <p className="mt-1 text-sm text-slate-500">
          Record actual supplier payments. Commission credits are maintained separately and are not payments, expenses, or profit deductions.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard label="Today’s Indian Oil Payment" value={money((summary?.todayPaymentPaise ?? 0) / 100)} tone="blue" />
        <SummaryCard label={`Payments · ${monthLabel}`} value={money((summary?.monthPaymentPaise ?? 0) / 100)} tone="green" />
        <SummaryCard label="Total Payments Made to Indian Oil" value={money((summary?.totalPaymentPaise ?? 0) / 100)} tone="orange" />
        <SummaryCard label={`Commission Credits · ${monthLabel} (separate)`} value={money((summary?.monthCommissionPaise ?? 0) / 100)} tone="purple" />
        <SummaryCard label="Total Commission Credits (separate)" value={money((summary?.totalCommissionPaise ?? 0) / 100)} tone="teal" />
        <SummaryCard label={`Log Charges · ${monthLabel} (separate)`} value={money((summary?.monthLogChargePaise ?? 0) / 100)} tone="orange" />
        <SummaryCard label="Total Log Charges (separate)" value={money((summary?.totalLogChargePaise ?? 0) / 100)} tone="blue" />
        <SummaryCard label={`EMI · ${monthLabel} (separate)`} value={money((summary?.monthEmiPaise ?? 0) / 100)} tone="green" />
        <SummaryCard label="Total EMI (separate)" value={money((summary?.totalEmiPaise ?? 0) / 100)} tone="purple" />
      </div>

      <form onSubmit={submit} className="app-card grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
        <div className="md:col-span-2 xl:col-span-3">
          <h3 className="font-bold text-slate-800">{editing ? "Edit Indian Oil Entry" : "New Entry"}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {editing
              ? "A reason is required and the change will be written to audit history."
              : "Record Indian Oil payments, commission credits, log charges, and EMI separately. Log charges and EMI stay out of supplier payment and commission totals."}
          </p>
        </div>
        <label className="block text-sm font-medium text-slate-700">
          Entry type
          <select
            required
            disabled={Boolean(editing)}
            value={entryType}
            onChange={event => setEntryType(event.target.value as IndianOilEntryType)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3"
          >
            <option value="payment">Payment made to Indian Oil</option>
            <option value="commission">Commission credit received</option>
            <option value="log_charge">Log charge</option>
            <option value="emi">EMI</option>
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          {dateLabels[entryType]}
          <input required type="date" value={dateKey} onChange={event => setDateKey(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-3" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          {amountLabels[entryType]}
          <input required type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-3" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          {entryType === "commission" ? "Credit Mode" : "Payment Mode"}
          <select required value={paymentMode} onChange={event => setPaymentMode(event.target.value as IndianOilPaymentMode)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3">
            {paymentModes.map(mode => <option key={mode} value={mode}>{mode}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Transaction Reference Number (optional)
          <input maxLength={100} value={referenceNumber} onChange={event => setReferenceNumber(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-3" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Remarks (optional)
          <input maxLength={500} value={remarks} onChange={event => setRemarks(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-3" />
        </label>
        {editing && (
          <label className="block text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-3">
            Reason for edit (required)
            <input required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-3" />
          </label>
        )}
        {message && <p role="status" className="text-sm text-green-700 md:col-span-2 xl:col-span-3">{message}</p>}
        {error && <p role="alert" className="text-sm text-red-700 md:col-span-2 xl:col-span-3">{error}</p>}
        <div className="flex flex-wrap gap-3 md:col-span-2 xl:col-span-3">
          <button disabled={submitting} className="primary-button disabled:opacity-60">
            {submitting ? "Saving..." : editing ? "Save audited changes" : entryType === "payment" ? "Save payment" : "Save commission credit"}
          </button>
          {editing && <button type="button" onClick={resetForm} className="rounded-lg border px-4 py-2 text-sm font-semibold">Cancel edit</button>}
        </div>
      </form>

      <section className="app-card p-5">
        <div className="flex flex-col gap-3">
          <div>
            <h3 className="font-bold text-slate-800">Indian Oil Account Entry History</h3>
            <p className="mt-1 text-xs text-slate-500">Reversed entries remain visible for audit and are excluded from totals.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="block text-sm font-medium text-slate-700">
              Entry type
              <select value={filterType} onChange={event => { setLoading(true); setPage(1); setFilterType(event.target.value as "all" | IndianOilEntryType); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3">
                <option value="all">All entries</option>
                <option value="payment">Payments only</option>
                <option value="commission">Commission credits only</option>
                <option value="log_charge">Log charges only</option>
                <option value="emi">EMI only</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Date-wise filter
              <input type="date" value={filterDate} onChange={event => { setLoading(true); setPage(1); setFilterDate(event.target.value); setFilterMonth(""); }} className="mt-1 w-full rounded-lg border border-slate-200 p-3" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Monthly filter
              <input type="month" value={filterMonth} onChange={event => { setLoading(true); setPage(1); setFilterMonth(event.target.value); setFilterDate(""); }} className="mt-1 w-full rounded-lg border border-slate-200 p-3" />
            </label>
            <div className="flex items-end">
              <button type="button" onClick={() => { if (filterDate || filterMonth || filterType !== "all") setLoading(true); setPage(1); setFilterDate(""); setFilterMonth(""); setFilterType("all"); }} className="w-full rounded-lg border px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Clear filters
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Entry</th>
                <th className="px-3 py-3">Amount</th>
                <th className="px-3 py-3">Mode</th>
                <th className="px-3 py-3">Reference</th>
                <th className="px-3 py-3">Remarks</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {result?.transactions.map(transaction => (
                <tr key={transaction._id} className="border-t border-slate-100 align-top">
                  <td className="whitespace-nowrap px-3 py-3">{displayDate(transaction.dateKey)}</td>
                  <td className="px-3 py-3">{entryTypeLabels[transaction.entryType]}</td>
                  <td className="whitespace-nowrap px-3 py-3 font-semibold">{money(transaction.amountPaise / 100)}</td>
                  <td className="px-3 py-3">{transaction.paymentMode}</td>
                  <td className="px-3 py-3">{transaction.referenceNumber || "-"}</td>
                  <td className="max-w-48 whitespace-normal px-3 py-3">{transaction.remarks || "-"}</td>
                  <td className="px-3 py-3">
                    {transaction.reversedAt
                      ? <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-700" title={transaction.reversalReason}>Reversed</span>
                      : <span className="rounded-full bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">Active</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    {transaction.reversedAt ? "-"
                      : <div className="flex gap-2">
                        <button type="button" onClick={() => editEntry(transaction)} className="font-semibold text-blue-700 hover:underline">Edit</button>
                        <button type="button" disabled={reversingId === transaction._id} onClick={() => void reverseEntry(transaction)} className="font-semibold text-red-700 hover:underline disabled:opacity-60">
                          {reversingId === transaction._id ? "Reversing..." : "Reverse"}
                        </button>
                      </div>}
                  </td>
                </tr>
              ))}
              {loading && <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">Loading Indian Oil history...</td></tr>}
              {!loading && result?.transactions.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No entries match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-600">
          <p>{result ? `${result.total} entr${result.total === 1 ? "y" : "ies"} · Page ${result.page} of ${result.pages}` : " "}</p>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage(current => Math.max(1, current - 1)); }} className="rounded-lg border px-3 py-2 disabled:opacity-50">Previous</button>
            <button type="button" disabled={!result || page >= result.pages || loading} onClick={() => { setLoading(true); setPage(current => current + 1); }} className="rounded-lg border px-3 py-2 disabled:opacity-50">Next</button>
          </div>
        </div>
      </section>
      <p className="text-xs text-slate-500">
        Supplier settlement records are separate from fuel invoices and expenses. Reconcile them against Indian Oil statements to avoid double-counting.
      </p>
    </section>
  );
}
