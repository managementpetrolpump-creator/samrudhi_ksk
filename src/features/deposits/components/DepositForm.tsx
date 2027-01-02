"use client";
import { FormEvent, useRef, useState } from "react";

export default function DepositForm() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [dateKey, setDateKey] = useState(today);
  const [depositDate, setDepositDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState<"cash" | "online">("cash");
  const [bankName, setBankName] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submitLock = useRef(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/deposits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey, depositDate, amount: Number(amount), source, bankName, referenceNumber, remarks }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save deposit.");
      setMessage(`Deposit of ₹${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} recorded.`);
      setAmount("");
      setReferenceNumber("");
      setRemarks("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save deposit.");
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="app-card grid w-full max-w-5xl gap-4 p-5 sm:grid-cols-2">
      <label className="field-label">Daily record date
        <input type="date" required value={dateKey} onChange={event => setDateKey(event.target.value)} className="field-control" />
      </label>
      <label className="field-label">Date deposited
        <input type="date" required value={depositDate} onChange={event => setDepositDate(event.target.value)} className="field-control" />
      </label>
      <label className="field-label">Amount deposited (₹)
        <input type="number" min="0.01" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} placeholder="0.00" className="field-control" />
      </label>
      <label className="field-label">Deposit source
        <select value={source} onChange={event => setSource(event.target.value as "cash" | "online")} className="field-control">
          <option value="cash">Physical cash</option>
          <option value="online">Online transfer</option>
        </select>
      </label>
      <label className="field-label">Bank name
        <input required maxLength={100} value={bankName} onChange={event => setBankName(event.target.value)} placeholder="Enter the receiving bank" className="field-control" />
      </label>
      <label className="field-label">Reference number (optional)
        <input maxLength={100} value={referenceNumber} onChange={event => setReferenceNumber(event.target.value)} placeholder="Transaction or deposit reference" className="field-control" />
      </label>
      <label className="field-label sm:col-span-2">Remarks (optional)
        <textarea maxLength={500} value={remarks} onChange={event => setRemarks(event.target.value)} className="field-control" rows={2} />
      </label>
      <p className="text-xs text-slate-500 sm:col-span-2">
        Choose the date of a submitted daily record. Cash deposits reduce counter cash; online deposits do not.
      </p>
      {message && <p role="status" className="text-sm text-green-700 sm:col-span-2">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button disabled={saving} className="primary-button disabled:opacity-60">
          {saving ? "Saving deposit..." : "Add money to pump bank account"}
        </button>
      </div>
    </form>
  );
}
