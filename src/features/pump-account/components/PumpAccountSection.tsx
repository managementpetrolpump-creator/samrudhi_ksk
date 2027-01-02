"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";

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
    <section id="pump-account" className="mt-8 scroll-mt-24 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Petrol Pump Account Balance</h2>
        <p className="mt-1 text-sm text-slate-500">
          Set the starting balance, then record money added. This balance is separate from counter cash, bank deposits, fuel sales, and Indian Oil payments.
        </p>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <BalanceCard
          label="Opening balance"
          value={loading ? "Loading..." : snapshot?.openingBalance ? money(snapshot.openingBalance.amountPaise / 100) : "Not set"}
        />
        <BalanceCard
          label="Money added"
          value={loading ? "Loading..." : money((snapshot?.totalMoneyInPaise ?? 0) / 100)}
        />
        <BalanceCard
          label="Current pump account balance"
          value={loading ? "Loading..." : money((snapshot?.currentBalancePaise ?? 0) / 100)}
          emphasized
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <form onSubmit={event => void saveOpeningBalance(event)} className="app-card space-y-4 p-5">
          <div>
            <h3 className="font-bold text-slate-800">{snapshot?.openingBalance ? "Update opening balance" : "Set opening balance"}</h3>
            <p className="mt-1 text-xs text-slate-500">Enter the money already in the pump account on its starting date. Changes are audited.</p>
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

        <form onSubmit={event => void saveMoneyIn(event)} className="app-card space-y-4 p-5">
          <div>
            <h3 className="font-bold text-slate-800">Add money to pump account</h3>
            <p className="mt-1 text-xs text-slate-500">Record each new amount added. This increases the pump account balance only.</p>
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
            <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Set the opening balance before recording money added.</p>
          )}
          <button disabled={savingMoneyIn || loading || !snapshot?.openingBalance} className="primary-button disabled:opacity-60">
            {savingMoneyIn ? "Saving..." : "Save money-in record"}
          </button>
        </form>
      </div>

      <section className="app-card overflow-hidden">
        <h3 className="border-b p-4 font-bold text-slate-800">Recent money-in records</h3>
        <div className="table-shell !rounded-none !border-0">
          <table>
            <thead><tr><th>Date</th><th>Details</th><th>Amount added</th></tr></thead>
            <tbody>
              {snapshot?.moneyInEntries.map(entry => (
                <tr key={entry._id}>
                  <td>{entry.dateKey}</td>
                  <td>{entry.note}</td>
                  <td className="font-semibold text-green-700">+{money(entry.amountPaise / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && snapshot?.moneyInEntries.length === 0 && (
            <p className="p-4 text-sm text-slate-500">No money-in records yet.</p>
          )}
        </div>
        <p className="border-t p-3 text-xs text-slate-500">Current balance includes the opening balance and all money-in records.</p>
      </section>
    </section>
  );
}
