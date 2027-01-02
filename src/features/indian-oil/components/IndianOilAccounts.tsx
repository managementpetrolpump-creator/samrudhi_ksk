"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import { ChevronDown, Landmark } from "lucide-react";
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

type SummaryMetric = { label: string; value: string };

function SummaryGroup({
  title,
  metrics,
  accent,
  layout = "rows",
}: {
  title: string;
  metrics: SummaryMetric[];
  accent: "green" | "blue" | "purple";
  layout?: "rows" | "grid";
}) {
  const accents = {
    green: "border-l-green-600",
    blue: "border-l-blue-600",
    purple: "border-l-purple-600",
  };
  return (
    <section className={`rounded-xl border border-l-4 border-slate-200 bg-white p-3 ${accents[accent]}`}>
      <h3 className="text-xs font-bold text-slate-700">{title}</h3>
      <dl className={`mt-2 ${layout === "grid" ? "grid grid-cols-2 gap-x-3 gap-y-2" : "space-y-2"}`}>
        {metrics.map(metric => (
          <div key={metric.label} className={`${layout === "grid" ? "border-t border-slate-100 pt-2" : "flex items-baseline justify-between gap-2 border-t border-slate-100 pt-2"} first:border-t-0 first:pt-0`}>
            <dt className="text-[11px] leading-snug text-slate-500">{metric.label}</dt>
            <dd className={`text-sm font-bold text-slate-900 ${layout === "grid" ? "mt-0.5" : "shrink-0 text-right"}`}>{metric.value}</dd>
          </div>
        ))}
      </dl>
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
  const summaryMoney = (value?: number) => result ? money((value ?? 0) / 100) : "—";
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
  const saveLabels: Record<IndianOilEntryType, string> = {
    payment: "Save Indian Oil payment",
    commission: "Save commission credit",
    log_charge: "Save log charge",
    emi: "Save EMI record",
  };

  return (
    <details id="indian-oil-account" name="cashbook-sections" className="app-card group mt-3 overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-700"><Landmark className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block font-bold text-slate-800">Indian Oil account</span>
            <span className="block text-xs text-slate-500">Payments, commission, log charges, and EMI</span>
          </span>
        </span>
        <span className="flex max-w-[42vw] shrink-0 items-center gap-2">
          <span className="truncate text-right text-xs font-semibold text-slate-500">
            {result
              ? `${monthLabel} · ${summaryMoney(summary?.monthPaymentPaise)} paid`
              : error
                ? "Totals unavailable"
                : "Loading totals..."}
          </span>
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>

      <div className="space-y-4 border-t border-slate-100 p-4 sm:p-5">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryGroup
            title="Payments to Indian Oil"
            accent="green"
            metrics={[
              { label: "Today", value: summaryMoney(summary?.todayPaymentPaise) },
              { label: monthLabel, value: summaryMoney(summary?.monthPaymentPaise) },
              { label: "All time", value: summaryMoney(summary?.totalPaymentPaise) },
            ]}
          />
          <SummaryGroup
            title="Commission credits · separate"
            accent="blue"
            metrics={[
              { label: monthLabel, value: summaryMoney(summary?.monthCommissionPaise) },
              { label: "All time", value: summaryMoney(summary?.totalCommissionPaise) },
            ]}
          />
          <SummaryGroup
            title="Other entries · separate"
            accent="purple"
            layout="grid"
            metrics={[
              { label: `Log charges · ${monthLabel}`, value: summaryMoney(summary?.monthLogChargePaise) },
              { label: "Log charges · all time", value: summaryMoney(summary?.totalLogChargePaise) },
              { label: `EMI · ${monthLabel}`, value: summaryMoney(summary?.monthEmiPaise) },
              { label: "EMI · all time", value: summaryMoney(summary?.totalEmiPaise) },
            ]}
          />
        </div>

        <form onSubmit={submit} className="app-card grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="flex flex-wrap items-start justify-between gap-2 sm:col-span-2 xl:col-span-3">
            <div>
              <h3 className="font-bold text-slate-800">{editing ? "Edit Indian Oil entry" : "Record an account entry"}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {editing
                  ? "A reason is required; the change is saved to audit history."
                  : "Select one entry type. Payments, credits, charges, and EMI are tracked separately."}
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{entryTypeLabels[entryType]}</span>
          </div>
          <label className="field-label">
            Entry type
            <select
              required
              disabled={Boolean(editing)}
              value={entryType}
              onChange={event => setEntryType(event.target.value as IndianOilEntryType)}
              className="field-control !mt-1 bg-white"
            >
              <option value="payment">Payment made to Indian Oil</option>
              <option value="commission">Commission credit received</option>
              <option value="log_charge">Log charge</option>
              <option value="emi">EMI</option>
            </select>
          </label>
          <label className="field-label">
            {dateLabels[entryType]}
            <input required type="date" value={dateKey} onChange={event => setDateKey(event.target.value)} className="field-control !mt-1" />
          </label>
          <label className="field-label">
            {amountLabels[entryType]}
            <input required type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} className="field-control !mt-1" />
          </label>
          <label className="field-label">
            {entryType === "commission" ? "Credit mode" : "Payment mode"}
            <select required value={paymentMode} onChange={event => setPaymentMode(event.target.value as IndianOilPaymentMode)} className="field-control !mt-1 bg-white">
              {paymentModes.map(mode => <option key={mode} value={mode}>{mode}</option>)}
            </select>
          </label>
          <label className="field-label">
            Reference number (optional)
            <input maxLength={100} value={referenceNumber} onChange={event => setReferenceNumber(event.target.value)} className="field-control !mt-1" />
          </label>
          <label className="field-label">
            Remarks (optional)
            <input maxLength={500} value={remarks} onChange={event => setRemarks(event.target.value)} className="field-control !mt-1" />
          </label>
          {editing && (
            <label className="field-label sm:col-span-2 xl:col-span-3">
              Reason for edit (required)
              <input required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} className="field-control !mt-1" />
            </label>
          )}
          {message && <p role="status" className="text-sm text-green-700 sm:col-span-2 xl:col-span-3">{message}</p>}
          <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-3">
            <button disabled={submitting} className="primary-button disabled:opacity-60">
              {submitting ? "Saving..." : editing ? "Save audited changes" : saveLabels[entryType]}
            </button>
            {editing && <button type="button" onClick={resetForm} className="rounded-lg border px-4 py-2 text-sm font-semibold">Cancel edit</button>}
          </div>
        </form>

        <section className="app-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-800">Entry history</h3>
              <p className="mt-1 text-xs text-slate-500">Reversed entries remain visible for audit and do not count in totals.</p>
            </div>
            {result && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{result.total} total</span>}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <label className="field-label">
              Entry type
              <select value={filterType} onChange={event => { setLoading(true); setPage(1); setFilterType(event.target.value as "all" | IndianOilEntryType); }} className="field-control !mt-1 bg-white">
                <option value="all">All entries</option>
                <option value="payment">Payments only</option>
                <option value="commission">Commission credits only</option>
                <option value="log_charge">Log charges only</option>
                <option value="emi">EMI only</option>
              </select>
            </label>
            <label className="field-label">
              Specific date
              <input type="date" value={filterDate} onChange={event => { setLoading(true); setPage(1); setFilterDate(event.target.value); setFilterMonth(""); }} className="field-control !mt-1" />
            </label>
            <label className="field-label">
              Month
              <input type="month" value={filterMonth} onChange={event => { setLoading(true); setPage(1); setFilterMonth(event.target.value); setFilterDate(""); }} className="field-control !mt-1" />
            </label>
            <div className="flex items-end">
              <button type="button" onClick={() => { if (filterDate || filterMonth || filterType !== "all") setLoading(true); setPage(1); setFilterDate(""); setFilterMonth(""); setFilterType("all"); }} className="w-full rounded-lg border px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Clear filters
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
            {loading ? (
              <p className="p-6 text-center text-sm text-slate-500">Loading entry history...</p>
            ) : result?.transactions.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-3">Date</th>
                      <th className="px-3 py-3">Entry</th>
                      <th className="px-3 py-3">Amount</th>
                      <th className="px-3 py-3">Details</th>
                      <th className="px-3 py-3">Status / actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.transactions.map(transaction => (
                      <tr key={transaction._id} className="border-t border-slate-100 align-top">
                        <td className="whitespace-nowrap px-3 py-3">{displayDate(transaction.dateKey)}</td>
                        <td className="px-3 py-3">{entryTypeLabels[transaction.entryType]}</td>
                        <td className="whitespace-nowrap px-3 py-3 font-semibold">{money(transaction.amountPaise / 100)}</td>
                        <td className="px-3 py-3">
                          <p>{transaction.paymentMode}</p>
                          {transaction.referenceNumber && <p className="mt-1 text-xs text-slate-500">Ref: {transaction.referenceNumber}</p>}
                          {transaction.remarks && <p className="mt-1 max-w-56 whitespace-normal text-xs text-slate-500">{transaction.remarks}</p>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          {transaction.reversedAt ? (
                            <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-700" title={transaction.reversalReason}>Reversed</span>
                          ) : (
                            <>
                              <span className="rounded-full bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">Active</span>
                              <div className="mt-2 flex gap-3">
                                <button type="button" onClick={() => editEntry(transaction)} className="font-semibold text-blue-700 hover:underline">Edit</button>
                                <button type="button" disabled={reversingId === transaction._id} onClick={() => void reverseEntry(transaction)} className="font-semibold text-red-700 hover:underline disabled:opacity-60">
                                  {reversingId === transaction._id ? "Reversing..." : "Reverse"}
                                </button>
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : result ? (
              <p className="p-6 text-center text-sm text-slate-500">No entries match these filters.</p>
            ) : (
              <p className="p-6 text-center text-sm text-slate-500">Entry history is unavailable. Check the error message above.</p>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-600">
            <p>{result ? `${result.total} entr${result.total === 1 ? "y" : "ies"} · Page ${result.page} of ${result.pages}` : " "}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage(current => Math.max(1, current - 1)); }} className="rounded-lg border px-3 py-2 disabled:opacity-50">Previous</button>
              <button type="button" disabled={!result || page >= result.pages || loading} onClick={() => { setLoading(true); setPage(current => current + 1); }} className="rounded-lg border px-3 py-2 disabled:opacity-50">Next</button>
            </div>
          </div>
        </section>
      </div>
    </details>
  );
}
