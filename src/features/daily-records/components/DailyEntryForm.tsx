"use client";

import { useEffect, useState, FormEvent } from "react";

type Previous = { previousDate: string | null; MS: number; HSD: number; openingCounterCash: number };

export default function DailyEntryForm() {
  const [previous, setPrevious] = useState<Previous>({ previousDate: null, MS: 0, HSD: 0, openingCounterCash: 0 });
  const [dateKey, setDateKey] = useState(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()));
  const [msClose, setMsClose] = useState("");
  const [msPrice, setMsPrice] = useState("");
  const [hsdClose, setHsdClose] = useState("");
  const [hsdPrice, setHsdPrice] = useState("");
  const [cash, setCash] = useState("");
  const [online, setOnline] = useState("");
  const [remarks, setRemarks] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/daily-records/previous-reading").then(r => r.json()).then(setPrevious).catch(() => setError("Could not load previous readings."));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault(); setLoading(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/daily-records", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateKey, MS: { closing: Number(msClose), sellingPrice: Number(msPrice) },
          HSD: { closing: Number(hsdClose), sellingPrice: Number(hsdPrice) },
          cashCollection: Number(cash), onlineCollection: Number(online),
          openingCounterCash: previous.openingCounterCash, remarks
        })
      });
      const data = await response.json();
      if (!response.ok) { setError(data.message || "Could not save record."); return; }
      setMessage("Daily record submitted successfully.");
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  }

  const num = (value: string) => Number(value || 0);
  const msLitres = Math.max(0, num(msClose) - previous.MS);
  const hsdLitres = Math.max(0, num(hsdClose) - previous.HSD);
  const estimated = msLitres * num(msPrice) + hsdLitres * num(hsdPrice);

  return <form onSubmit={submit} className="space-y-6 rounded-xl border border-slate-200 bg-white p-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Business date<input type="date" required value={dateKey} onChange={e => setDateKey(e.target.value)} className="mt-2 w-full rounded-lg border p-3" /></label>
      <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Previous reading date: {previous.previousDate ?? "Initial setup"}<br/>Opening readings are carried forward automatically.</div>
    </div>
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="space-y-3 rounded-lg border p-4">
        <h2 className="font-semibold">Dispenser 1 · MS Petrol</h2>
        <label className="block text-sm">Opening reading<input readOnly value={previous.MS} className="mt-1 w-full rounded-lg bg-slate-100 p-3" /></label>
        <label className="block text-sm">Closing reading<input required type="number" min={previous.MS} step="0.001" value={msClose} onChange={e => setMsClose(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
        <label className="block text-sm">Selling price per litre<input required type="number" min="0.01" step="0.01" value={msPrice} onChange={e => setMsPrice(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
        <p className="text-sm text-slate-600">Litres: {msLitres.toFixed(3)}</p>
      </section>
      <section className="space-y-3 rounded-lg border p-4">
        <h2 className="font-semibold">Dispenser 2 · HSD Diesel</h2>
        <label className="block text-sm">Opening reading<input readOnly value={previous.HSD} className="mt-1 w-full rounded-lg bg-slate-100 p-3" /></label>
        <label className="block text-sm">Closing reading<input required type="number" min={previous.HSD} step="0.001" value={hsdClose} onChange={e => setHsdClose(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
        <label className="block text-sm">Selling price per litre<input required type="number" min="0.01" step="0.01" value={hsdPrice} onChange={e => setHsdPrice(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
        <p className="text-sm text-slate-600">Litres: {hsdLitres.toFixed(3)}</p>
      </section>
    </div>
    <section className="grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
      <label className="text-sm">Cash collection (₹)<input required type="number" min="0" step="0.01" value={cash} onChange={e => setCash(e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-3" /></label>
      <label className="text-sm">Online collection (₹)<input required type="number" min="0" step="0.01" value={online} onChange={e => setOnline(e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-3" /></label>
      <div className="sm:col-span-2"><p className="text-sm text-slate-500">Estimated fuel sales</p><p className="text-2xl font-bold">₹{estimated.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p><p className="text-xs text-slate-500">Final values are recalculated and validated on the server.</p></div>
    </section>
    <label className="block text-sm">Remarks<textarea value={remarks} onChange={e => setRemarks(e.target.value)} maxLength={1000} className="mt-1 w-full rounded-lg border p-3" rows={3} /></label>
    {message && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{message}</p>}
    {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <button disabled={loading} className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{loading ? "Submitting..." : "Submit daily closing"}</button>
  </form>;
}
