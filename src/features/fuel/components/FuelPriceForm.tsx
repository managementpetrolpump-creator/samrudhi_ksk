"use client";

import { FormEvent, useState } from "react";
import { Fuel } from "lucide-react";

type FuelPriceFormProps = {
  initialMS: number;
  initialHSD: number;
  initialMSBuyingPrice: number;
  initialHSDBuyingPrice: number;
};

export default function FuelPriceForm({ initialMS, initialHSD, initialMSBuyingPrice, initialHSDBuyingPrice }: FuelPriceFormProps) {
  const [ms, setMs] = useState(initialMS.toFixed(2));
  const [hsd, setHsd] = useState(initialHSD.toFixed(2));
  const [msBuyingPrice, setMsBuyingPrice] = useState(initialMSBuyingPrice.toFixed(2));
  const [hsdBuyingPrice, setHsdBuyingPrice] = useState(initialHSDBuyingPrice.toFixed(2));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/fuel-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          MS: Number(ms),
          HSD: Number(hsd),
          MSBuyingPrice: Number(msBuyingPrice),
          HSDBuyingPrice: Number(hsdBuyingPrice),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save fuel prices.");
      setMs(Number(data.MS).toFixed(2));
      setHsd(Number(data.HSD).toFixed(2));
      setMsBuyingPrice(Number(data.MSBuyingPrice).toFixed(2));
      setHsdBuyingPrice(Number(data.HSDBuyingPrice).toFixed(2));
      setMessage("Fuel buying and selling prices updated successfully.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save fuel prices.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-5 md:grid-cols-2">
      <FuelPriceCard
        label="MS (Petrol)"
        sellingPrice={ms}
        setSellingPrice={setMs}
        buyingPrice={msBuyingPrice}
        setBuyingPrice={setMsBuyingPrice}
        color="blue"
      />
      <FuelPriceCard
        label="HSD (Diesel)"
        sellingPrice={hsd}
        setSellingPrice={setHsd}
        buyingPrice={hsdBuyingPrice}
        setBuyingPrice={setHsdBuyingPrice}
        color="orange"
      />
      {message && <p role="status" className="text-sm text-green-700 md:col-span-2">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p>}
      <button disabled={loading} className="primary-button w-fit md:col-span-2">{loading ? "Saving..." : "Save prices"}</button>
    </form>
  );
}

function FuelPriceCard({
  label,
  sellingPrice,
  setSellingPrice,
  buyingPrice,
  setBuyingPrice,
  color,
}: {
  label: string;
  sellingPrice: string;
  setSellingPrice: (value: string) => void;
  buyingPrice: string;
  setBuyingPrice: (value: string) => void;
  color: "blue" | "orange";
}) {
  const inputClassName = "w-full border-0 p-3 font-bold shadow-none";
  return (
    <section className="app-card p-6">
      <div className={`grid h-12 w-12 place-items-center rounded-xl ${color === "blue" ? "bg-blue-100 text-blue-600" : "bg-orange-100 text-orange-600"}`}><Fuel className="h-7 w-7" /></div>
      <h2 className="mt-4 text-lg font-bold">{label}</h2>
      <label className="field-label mt-5">Selling price per litre
        <span className="mt-2 flex items-center rounded-lg border border-slate-200 px-3">
          <span className="text-slate-400">₹</span>
          <input required type="number" min="0.01" step="0.01" value={sellingPrice} onChange={event => setSellingPrice(event.target.value)} className={inputClassName} />
        </span>
      </label>
      <label className="field-label mt-4">Buying price per litre
        <span className="mt-2 flex items-center rounded-lg border border-slate-200 px-3">
          <span className="text-slate-400">₹</span>
          <input required type="number" min="0" step="0.01" value={buyingPrice} onChange={event => setBuyingPrice(event.target.value)} className={inputClassName} />
        </span>
      </label>
    </section>
  );
}
