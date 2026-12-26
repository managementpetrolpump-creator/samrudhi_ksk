"use client";

import { useEffect, useState, FormEvent } from "react";

type Previous = {
  previousDate: string | null;
  dispenser1: { MS: number; HSD: number };
  dispenser2: { MS: number; HSD: number };
  openingCounterCash: number;
};

export default function DailyEntryForm() {
  const [previous, setPrevious] = useState<Previous>({
    previousDate: null,
    dispenser1: { MS: 0, HSD: 0 },
    dispenser2: { MS: 0, HSD: 0 },
    openingCounterCash: 0,
  });
  const [dateKey, setDateKey] = useState(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()));
  const [d1MsClose, setD1MsClose] = useState("");
  const [d1MsPrice, setD1MsPrice] = useState("");
  const [d1HsdClose, setD1HsdClose] = useState("");
  const [d1HsdPrice, setD1HsdPrice] = useState("");
  const [d2MsClose, setD2MsClose] = useState("");
  const [d2MsPrice, setD2MsPrice] = useState("");
  const [d2HsdClose, setD2HsdClose] = useState("");
  const [d2HsdPrice, setD2HsdPrice] = useState("");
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
          dateKey,
          dispenser1: {
            MS: { closing: Number(d1MsClose), sellingPrice: Number(d1MsPrice) },
            HSD: { closing: Number(d1HsdClose), sellingPrice: Number(d1HsdPrice) },
          },
          dispenser2: {
            MS: { closing: Number(d2MsClose), sellingPrice: Number(d2MsPrice) },
            HSD: { closing: Number(d2HsdClose), sellingPrice: Number(d2HsdPrice) },
          },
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
  const d1MsLitres = Math.max(0, num(d1MsClose) - previous.dispenser1.MS);
  const d1HsdLitres = Math.max(0, num(d1HsdClose) - previous.dispenser1.HSD);
  const d2MsLitres = Math.max(0, num(d2MsClose) - previous.dispenser2.MS);
  const d2HsdLitres = Math.max(0, num(d2HsdClose) - previous.dispenser2.HSD);
  const estimated =
    d1MsLitres * num(d1MsPrice) + d1HsdLitres * num(d1HsdPrice) +
    d2MsLitres * num(d2MsPrice) + d2HsdLitres * num(d2HsdPrice);

  return <form onSubmit={submit} className="space-y-6 rounded-xl border border-slate-200 bg-white p-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Business date<input type="date" required value={dateKey} onChange={e => setDateKey(e.target.value)} className="mt-2 w-full rounded-lg border p-3" /></label>
      <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Previous reading date: {previous.previousDate ?? "Initial setup"}<br/>Opening readings are carried forward automatically.</div>
    </div>
    <div className="grid gap-5 lg:grid-cols-2">
      {([
        { dispenser: 1, fuel: "MS", label: "Dispenser 1 · Petrol (MS)", opening: previous.dispenser1.MS, close: d1MsClose, setClose: setD1MsClose, price: d1MsPrice, setPrice: setD1MsPrice, litres: d1MsLitres },
        { dispenser: 1, fuel: "HSD", label: "Dispenser 1 · Diesel (HSD)", opening: previous.dispenser1.HSD, close: d1HsdClose, setClose: setD1HsdClose, price: d1HsdPrice, setPrice: setD1HsdPrice, litres: d1HsdLitres },
        { dispenser: 2, fuel: "MS", label: "Dispenser 2 · Petrol (MS)", opening: previous.dispenser2.MS, close: d2MsClose, setClose: setD2MsClose, price: d2MsPrice, setPrice: setD2MsPrice, litres: d2MsLitres },
        { dispenser: 2, fuel: "HSD", label: "Dispenser 2 · Diesel (HSD)", opening: previous.dispenser2.HSD, close: d2HsdClose, setClose: setD2HsdClose, price: d2HsdPrice, setPrice: setD2HsdPrice, litres: d2HsdLitres },
      ]).map(item => (
        <section key={`${item.dispenser}-${item.fuel}`} className="space-y-3 rounded-lg border p-4">
          <h2 className="font-semibold">{item.label}</h2>
          <label className="block text-sm">Opening reading<input readOnly value={item.opening} className="mt-1 w-full rounded-lg bg-slate-100 p-3" /></label>
          <label className="block text-sm">Closing reading<input required type="number" min={item.opening} step="0.001" value={item.close} onChange={e => item.setClose(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
          <label className="block text-sm">Selling price per litre<input required type="number" min="0.01" step="0.01" value={item.price} onChange={e => item.setPrice(e.target.value)} className="mt-1 w-full rounded-lg border p-3" /></label>
          <p className="text-sm text-slate-600">Litres: {item.litres.toFixed(3)}</p>
        </section>
      ))}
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
