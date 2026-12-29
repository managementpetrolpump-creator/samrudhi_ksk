"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { FuelType } from "@/features/fuel/schemas/inventory";

type Purchase = {
  _id: string;
  fuelType: FuelType;
  dateKey: string;
  supplierName: string;
  litres: number;
  buyingPricePaise: number;
  totalCostPaise: number;
  invoiceNumber: string;
};
type StockCount = {
  _id: string;
  fuelType: FuelType;
  dateKey: string;
  bookLitres: number;
  physicalLitres: number;
  varianceLitres: number;
  reason: string;
};

function todayDateKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function formatLitres(value: number) {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 3 });
}

export default function FuelInventoryManager({
  initialMSStock,
  initialHSDStock,
  initialMSBuyingPrice,
  initialHSDBuyingPrice,
}: {
  initialMSStock: number;
  initialHSDStock: number;
  initialMSBuyingPrice: number;
  initialHSDBuyingPrice: number;
}) {
  const [stock, setStock] = useState<Record<FuelType, number>>({ MS: initialMSStock, HSD: initialHSDStock });
  const [buyingRates, setBuyingRates] = useState<Record<FuelType, number>>({
    MS: initialMSBuyingPrice,
    HSD: initialHSDBuyingPrice,
  });
  const [fuelType, setFuelType] = useState<FuelType>("MS");
  const [dateKey, setDateKey] = useState(todayDateKey);
  const [supplierName, setSupplierName] = useState("");
  const [litres, setLitres] = useState("");
  const [buyingPrice, setBuyingPrice] = useState((initialMSBuyingPrice || 0).toFixed(2));
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseRemarks, setPurchaseRemarks] = useState("");
  const [countFuelType, setCountFuelType] = useState<FuelType>("MS");
  const [countDateKey, setCountDateKey] = useState(todayDateKey);
  const [physicalLitres, setPhysicalLitres] = useState("");
  const [countReason, setCountReason] = useState("");
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [stockCounts, setStockCounts] = useState<StockCount[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const purchaseKey = useRef<string | null>(null);
  const countKey = useRef<string | null>(null);

  useEffect(() => {
    void refreshInventory();
  }, []);

  async function refreshInventory() {
    try {
      const [purchaseResponse, countResponse] = await Promise.all([
        fetch("/api/fuel-purchases"),
        fetch("/api/fuel-stock-counts"),
      ]);
      const [purchaseData, countData] = await Promise.all([purchaseResponse.json(), countResponse.json()]);
      if (!purchaseResponse.ok) throw new Error(purchaseData.message || "Could not load fuel purchases.");
      if (!countResponse.ok) throw new Error(countData.message || "Could not load fuel stock counts.");
      setPurchases(purchaseData.purchases);
      setStock(purchaseData.stock);
      setBuyingRates(purchaseData.buyingPrice);
      setStockCounts(countData.stockCounts);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load fuel inventory history.");
    }
  }

  function changeFuelType(value: FuelType) {
    setFuelType(value);
    setBuyingPrice((buyingRates[value] || 0).toFixed(2));
  }

  async function submitPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    purchaseKey.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/fuel-purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": purchaseKey.current },
        body: JSON.stringify({
          fuelType,
          dateKey,
          supplierName,
          litres: Number(litres),
          buyingPrice: Number(buyingPrice),
          invoiceNumber,
          remarks: purchaseRemarks,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save fuel purchase.");
      purchaseKey.current = null;
      setSupplierName("");
      setLitres("");
      setInvoiceNumber("");
      setPurchaseRemarks("");
      setMessage(`${fuelType} bulk delivery recorded. ${formatLitres(data.purchase.litres)} L added to stock.`);
      await refreshInventory();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save fuel purchase.");
    } finally {
      setLoading(false);
    }
  }

  async function submitCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    countKey.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/fuel-stock-counts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": countKey.current },
        body: JSON.stringify({
          fuelType: countFuelType,
          dateKey: countDateKey,
          physicalLitres: Number(physicalLitres),
          reason: countReason,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save physical fuel count.");
      countKey.current = null;
      setStock(current => ({ ...current, [countFuelType]: data.stockCount.physicalLitres }));
      setPhysicalLitres("");
      setCountReason("");
      const variance = Number(data.stockCount.varianceLitres);
      setMessage(`${countFuelType} stock reconciled. Variance: ${variance > 0 ? "+" : ""}${formatLitres(variance)} L.`);
      await refreshInventory();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save physical fuel count.");
    } finally {
      setLoading(false);
    }
  }

  const normalizedLitres = Math.round(Number(litres) * 1000) / 1000;
  const buyingPricePaise = Math.round(Number(buyingPrice) * 100);
  const calculatedCostPaise = Math.round(normalizedLitres * buyingPricePaise);

  return (
    <section className="mt-8 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Fuel Inventory</h2>
        <p className="mt-1 text-sm text-slate-500">Record bulk deliveries, reconcile physical tank counts, and track stock used in daily sales.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(["MS", "HSD"] as const).map(type => (
          <div className="app-card p-5" key={type}>
            <p className="text-sm font-semibold text-slate-500">{type === "MS" ? "MS (Petrol)" : "HSD (Diesel)"} available stock</p>
            <p className="mt-2 text-2xl font-bold">{formatLitres(stock[type])} L</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <form onSubmit={submitPurchase} className="app-card space-y-4 p-5">
          <div>
            <h3 className="font-bold">Record bulk fuel purchase</h3>
            <p className="mt-1 text-xs text-slate-500">Received litres are added to available stock. Total cost is calculated from litres × buying rate.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">Fuel type
              <select required value={fuelType} onChange={event => changeFuelType(event.target.value as FuelType)} className="mt-2 w-full">
                <option value="MS">MS (Petrol)</option><option value="HSD">HSD (Diesel)</option>
              </select>
            </label>
            <label className="field-label">Delivery date
              <input required type="date" value={dateKey} onChange={event => setDateKey(event.target.value)} className="mt-2 w-full" />
            </label>
            <label className="field-label sm:col-span-2">Supplier
              <input required maxLength={150} value={supplierName} onChange={event => setSupplierName(event.target.value)} placeholder="Supplier name" className="mt-2 w-full" />
            </label>
            <label className="field-label">Quantity received (litres)
              <input required type="number" min="0.001" max="1000000" step="0.001" value={litres} onChange={event => setLitres(event.target.value)} className="mt-2 w-full" />
            </label>
            <label className="field-label">Buying rate per litre (₹)
              <input required type="number" min="0.01" max="1000000" step="0.01" value={buyingPrice} onChange={event => setBuyingPrice(event.target.value)} className="mt-2 w-full" />
            </label>
            <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2">
              <p className="text-xs text-slate-500">Calculated purchase total</p>
              <p className="mt-1 font-bold">₹{Number.isFinite(calculatedCostPaise) ? (calculatedCostPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}</p>
            </div>
            <label className="field-label">Invoice / delivery reference
              <input maxLength={100} value={invoiceNumber} onChange={event => setInvoiceNumber(event.target.value)} className="mt-2 w-full" />
            </label>
            <label className="field-label">Remarks
              <input maxLength={500} value={purchaseRemarks} onChange={event => setPurchaseRemarks(event.target.value)} className="mt-2 w-full" />
            </label>
          </div>
          <button disabled={loading} className="primary-button">{loading ? "Saving..." : "Record delivery"}</button>
        </form>

        <form onSubmit={submitCount} className="app-card space-y-4 p-5">
          <div>
            <h3 className="font-bold">Reconcile physical stock count</h3>
            <p className="mt-1 text-xs text-slate-500">Enter the measured tank stock. The difference from book stock is saved as an audited variance.</p>
            <p className="mt-1 text-xs text-slate-500">When setting up inventory for the first time, enter the current measured stock here before recording daily sales.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">Fuel type
              <select required value={countFuelType} onChange={event => setCountFuelType(event.target.value as FuelType)} className="mt-2 w-full">
                <option value="MS">MS (Petrol)</option><option value="HSD">HSD (Diesel)</option>
              </select>
            </label>
            <label className="field-label">Count date
              <input required type="date" value={countDateKey} onChange={event => setCountDateKey(event.target.value)} className="mt-2 w-full" />
            </label>
            <p className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">Current book stock: <b>{formatLitres(stock[countFuelType])} L</b></p>
            <label className="field-label sm:col-span-2">Physical stock measured (litres)
              <input required type="number" min="0" max="1000000" step="0.001" value={physicalLitres} onChange={event => setPhysicalLitres(event.target.value)} className="mt-2 w-full" />
            </label>
            <label className="field-label sm:col-span-2">Reason / count notes
              <input required maxLength={500} value={countReason} onChange={event => setCountReason(event.target.value)} placeholder="Routine tank dip, delivery check, or variance explanation" className="mt-2 w-full" />
            </label>
          </div>
          <button disabled={loading} className="primary-button">{loading ? "Saving..." : "Save physical count"}</button>
        </form>
      </div>

      {message && <p role="status" className="text-sm text-green-700">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="app-card overflow-hidden">
          <h3 className="border-b p-4 font-bold">Recent bulk deliveries</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Fuel / supplier</th><th className="p-3">Quantity</th><th className="p-3">Rate</th><th className="p-3">Total</th></tr></thead>
              <tbody>{purchases.map(purchase => (
                <tr key={purchase._id} className="border-t">
                  <td className="p-3">{purchase.dateKey}</td>
                  <td className="p-3">{purchase.fuelType} · {purchase.supplierName}{purchase.invoiceNumber && <span className="block text-xs text-slate-400">{purchase.invoiceNumber}</span>}</td>
                  <td className="p-3">{formatLitres(purchase.litres)} L</td>
                  <td className="p-3">₹{(purchase.buyingPricePaise / 100).toFixed(2)}</td>
                  <td className="p-3">₹{(purchase.totalCostPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {purchases.length === 0 && <p className="p-4 text-sm text-slate-500">No bulk deliveries recorded yet.</p>}
        </section>

        <section className="app-card overflow-hidden">
          <h3 className="border-b p-4 font-bold">Recent physical stock counts</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Fuel</th><th className="p-3">Book</th><th className="p-3">Physical</th><th className="p-3">Variance</th></tr></thead>
              <tbody>{stockCounts.map(count => (
                <tr key={count._id} className="border-t">
                  <td className="p-3">{count.dateKey}</td>
                  <td className="p-3">{count.fuelType}</td>
                  <td className="p-3">{formatLitres(count.bookLitres)} L</td>
                  <td className="p-3">{formatLitres(count.physicalLitres)} L</td>
                  <td className={`p-3 font-semibold ${count.varianceLitres < 0 ? "text-red-700" : count.varianceLitres > 0 ? "text-green-700" : ""}`}>{count.varianceLitres > 0 ? "+" : ""}{formatLitres(count.varianceLitres)} L</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {stockCounts.length === 0 && <p className="p-4 text-sm text-slate-500">No physical stock counts recorded yet.</p>}
        </section>
      </div>
    </section>
  );
}
