"use client";
import { FormEvent, useState } from "react";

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

  async function submit(e: FormEvent) {
    e.preventDefault(); setMessage(""); setError("");
    const response = await fetch("/api/deposits", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dateKey, depositDate, amount: Number(amount), source, bankName, referenceNumber, remarks })
    });
    const data = await response.json();
    if (!response.ok) { setError(data.message || "Unable to save deposit."); return; }
    setMessage("Deposit saved. You can add another deposit.");
    setAmount(""); setReferenceNumber(""); setRemarks("");
  }

  return <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-xl border bg-white p-5">
    <label className="block text-sm">Daily record date<input type="date" required value={dateKey} onChange={e => setDateKey(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
    <label className="block text-sm">Deposit date<input type="date" required value={depositDate} onChange={e => setDepositDate(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
    <label className="block text-sm">Amount (₹)<input type="number" min="0.01" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
    <label className="block text-sm">Deposit source<select value={source} onChange={e => setSource(e.target.value as "cash" | "online")} className="mt-1 w-full rounded-lg border p-3"><option value="cash">Physical cash</option><option value="online">Online transfer</option></select></label>
    <label className="block text-sm">Bank name<input required value={bankName} onChange={e => setBankName(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
    <label className="block text-sm">Reference number<input value={referenceNumber} onChange={e => setReferenceNumber(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
    <label className="block text-sm">Remarks<textarea value={remarks} onChange={e => setRemarks(e.target.value)} className="mt-1 w-full rounded-lg border p-3" rows={2} /></label>
    {message && <p className="text-sm text-green-700">{message}</p>}{error && <p className="text-sm text-red-700">{error}</p>}
    <button className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white">Save deposit</button>
  </form>;
}
