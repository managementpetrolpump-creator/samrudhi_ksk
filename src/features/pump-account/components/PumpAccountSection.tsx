"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import { ChevronDown, Wallet } from "lucide-react";

type AccountEntry = {
  _id: string;
  entryType: "opening_balance" | "money_in";
  dateKey: string;
  amountPaise: number;
  note: string;
};

type AccountSnapshot = {
  openingBalance: AccountEntry | null;
  totalMoneyInPaise: number;
  currentBalancePaise: number;
  moneyInEntries: AccountEntry[];
};

function todayDateKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function newIdempotencyKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function BalanceCard({ label, value, emphasized = false }: { label: string; value: string; emphasized?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${emphasized ? "border-green-200 bg-green-50" : "border-slate-200 bg-white"}`}>
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className={`mt-2 text-xl font-bold ${emphasized ? "text-green-800" : "text-slate-800"}`}>{value}</p>
    </div>
  );
}

export default function PumpAccountSection() {
  const [snapshot, setSnapshot] = useState<AccountSnapshot | null>(null);
  const [openingDate, setOpeningDate] = useState(todayDateKey);
  const [openingAmount, setOpeningAmount] = useState("");
  const [openingNote, setOpeningNote] = useState("");
  const [moneyInDate, setMoneyInDate] = useState(todayDateKey);
  const [moneyInAmount, setMoneyInAmount] = useState("");
  const [moneyInNote, setMoneyInNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingOpening, setSavingOpening] = useState(false);
  const [savingMoneyIn, setSavingMoneyIn] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const moneyInKey = useRef("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/pump-account", { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load the pump account.");
        const nextSnapshot = data as AccountSnapshot;
        setSnapshot(nextSnapshot);
        if (nextSnapshot.openingBalance) {
          setOpeningDate(nextSnapshot.openingBalance.dateKey);
          setOpeningAmount((nextSnapshot.openingBalance.amountPaise / 100).toFixed(2));
          setOpeningNote(nextSnapshot.openingBalance.note);
        }
        setError("");
      })
      .catch(loadError => {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Could not load the pump account.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  const accountValue = (amountPaise?: number) =>
    loading ? "Loading..." : error ? "Unavailable" : money((amountPaise ?? 0) / 100);

  async function saveOpeningBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingOpening(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/pump-account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey: openingDate, amount: Number(openingAmount), note: openingNote }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save the opening balance.");
      setMessage(data.changed ? "Opening balance saved and audit recorded." : "Opening balance is already up to date.");
      setRefreshKey(value => value + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save the opening balance.");
    } finally {
      setSavingOpening(false);
    }
  }

  async function saveMoneyIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingMoneyIn(true);
    setMessage("");
    setError("");
    moneyInKey.current ||= newIdempotencyKey();
    try {
      const response = await fetch("/api/pump-account", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": moneyInKey.current,
        },
        body: JSON.stringify({ dateKey: moneyInDate, amount: Number(moneyInAmount), note: moneyInNote }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save the money-in record.");
      moneyInKey.current = "";
      setMoneyInAmount("");
      setMoneyInNote("");
      setMessage(data.duplicate ? "This money-in record was already saved." : "Money added to the pump account.");
      setRefreshKey(value => value + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save the money-in record.");
    } finally {
      setSavingMoneyIn(false);
    }
  }

  return (
    <details id="pump-account" name="cashbook-sections" className="app-card group mt-3 overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Wallet className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block font-bold text-slate-800">Petrol Pump Account Balance</span>
            <span className="block text-xs text-slate-500">Starting balance and money-in records</span>
          </span>
        </span>
        <span className="flex max-w-[42vw] shrink-0 items-center gap-2">
          <span className="truncate text-right text-xs text-slate-500">
            {loading
              ? "Loading..."
              : error
                ? "Balance unavailable"
                : snapshot?.openingBalance
                  ? `Balance ${money((snapshot.currentBalancePaise ?? 0) / 100)}`
                  : "Opening balance not set"}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
        </span>
      </summary>

      <div className="space-y-4 border-t border-slate-100 p-4 sm:p-5">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}

        <div className="grid gap-3 sm:grid-cols-3">
          <BalanceCard
            label="Opening balance"
            value={loading ? "Loading..." : error ? "Unavailable" : snapshot?.openingBalance ? money(snapshot.openingBalance.amountPaise / 100) : "Not set"}
          />
          <BalanceCard
            label="Money added"
            value={accountValue(snapshot?.totalMoneyInPaise)}
          />
          <BalanceCard
            label="Current pump account balance"
            value={accountValue(snapshot?.currentBalancePaise)}
            emphasized
          />
        </div>

        <div className="grid items-stretch gap-3 sm:grid-cols-2">
          <form onSubmit={event => void saveOpeningBalance(event)} className="app-card space-y-3 p-4">
            <div>
              <h3 className="font-bold text-slate-800">{snapshot?.openingBalance ? "Update opening balance" : "Set opening balance"}</h3>
              <p className="mt-1 text-xs text-slate-500">Starting money on the selected date. Changes are audited.</p>
            </div>
            <label className="field-label">Opening date
              <input type="date" required value={openingDate} onChange={event => setOpeningDate(event.target.value)} className="field-control" />
            </label>
            <label className="field-label">Starting amount (₹)
              <input type="number" min="0" step="0.01" required value={openingAmount} onChange={event => setOpeningAmount(event.target.value)} placeholder="0.00" className="field-control" />
            </label>
            <label className="field-label">Note (required)
              <input required maxLength={500} value={openingNote} onChange={event => setOpeningNote(event.target.value)} placeholder="Reason or opening balance reference" className="field-control" />
            </label>
            <button disabled={savingOpening || loading} className="primary-button disabled:opacity-60">
              {savingOpening ? "Saving..." : snapshot?.openingBalance ? "Save opening balance" : "Set opening balance"}
            </button>
          </form>

          <form onSubmit={event => void saveMoneyIn(event)} className="app-card space-y-3 p-4">
            <div>
              <h3 className="font-bold text-slate-800">Add money to pump account</h3>
              <p className="mt-1 text-xs text-slate-500">This increases the pump account balance only.</p>
            </div>
            <label className="field-label">Date received
              <input type="date" required value={moneyInDate} onChange={event => setMoneyInDate(event.target.value)} className="field-control" />
            </label>
            <label className="field-label">Amount added (₹)
              <input type="number" min="0.01" step="0.01" required value={moneyInAmount} onChange={event => setMoneyInAmount(event.target.value)} placeholder="0.00" className="field-control" />
            </label>
            <label className="field-label">Note (required)
              <input required maxLength={500} value={moneyInNote} onChange={event => setMoneyInNote(event.target.value)} placeholder="Where the money came from" className="field-control" />
            </label>
            {!snapshot?.openingBalance && !loading && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Set the opening balance first to enable money-in records.</p>
            )}
            <button disabled={savingMoneyIn || loading || !snapshot?.openingBalance} className="primary-button disabled:opacity-60">
              {savingMoneyIn ? "Saving..." : "Save money-in record"}
            </button>
          </form>
        </div>

        <details className="app-card group/history overflow-hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block font-bold text-slate-800">Money-in history</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                {loading
                  ? "Loading records..."
                  : error
                    ? "History unavailable"
                    : `${snapshot?.moneyInEntries.length ?? 0} recent records · included in current balance`}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open/history:rotate-180" />
          </summary>
          <div className="border-t border-slate-100">
            {loading ? (
              <p className="p-4 text-sm text-slate-500">Loading money-in history...</p>
            ) : snapshot?.moneyInEntries.length ? (
              <div className="table-shell max-h-72 overflow-y-auto !rounded-none !border-0">
                <table>
                  <thead className="sticky top-0 z-10"><tr><th>Date</th><th>Details</th><th>Amount added</th></tr></thead>
                  <tbody>
                    {snapshot.moneyInEntries.map(entry => (
                      <tr key={entry._id}>
                        <td>{entry.dateKey}</td>
                        <td>{entry.note}</td>
                        <td className="font-semibold text-green-700">+{money(entry.amountPaise / 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-4 text-sm text-slate-500">No money-in records yet.</p>
            )}
          </div>
        </details>
      </div>
    </details>
  );
}
