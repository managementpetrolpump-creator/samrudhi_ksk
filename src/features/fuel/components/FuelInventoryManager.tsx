"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { DipCalibrationPoint } from "@/lib/calculations";
import { calculateLitresFromDip } from "@/lib/calculations";
import type { FuelTankCalibrationInput, FuelType } from "@/features/fuel/schemas/inventory";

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
  dipCm?: number;
  bookLitres: number;
  physicalLitres: number;
  varianceLitres: number;
  reason: string;
};
type TankCalibration = {
  fuelType: FuelType;
  points: DipCalibrationPoint[];
};

const INITIAL_DIP_CM: Record<FuelType, string> = { MS: "18.5", HSD: "26.0" };
const INITIAL_CALIBRATION_DRAFTS: Record<FuelType, string> = {
  MS: "0=0\n18.5=124.5",
  HSD: "0=0\n26=210.75",
};
const KNOWN_DIP_READINGS: Record<FuelType, { dipCm: number; litres: number }> = {
  MS: { dipCm: 18.5, litres: 124.5 },
  HSD: { dipCm: 26, litres: 210.75 },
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
  canManageCalibration,
}: {
  initialMSStock: number;
  initialHSDStock: number;
  initialMSBuyingPrice: number;
  initialHSDBuyingPrice: number;
  canManageCalibration: boolean;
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
  const [countDateKey, setCountDateKey] = useState(todayDateKey);
  const [dipCm, setDipCm] = useState(INITIAL_DIP_CM);
  const [countReasons, setCountReasons] = useState<Record<FuelType, string>>({ MS: "", HSD: "" });
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [stockCounts, setStockCounts] = useState<StockCount[]>([]);
  const [calibrations, setCalibrations] = useState<Record<FuelType, DipCalibrationPoint[] | null>>({ MS: null, HSD: null });
  const [calibrationDrafts, setCalibrationDrafts] = useState(INITIAL_CALIBRATION_DRAFTS);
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
      const [purchaseResponse, countResponse, calibrationResponse] = await Promise.all([
        fetch("/api/fuel-purchases"),
        fetch("/api/fuel-stock-counts"),
        fetch("/api/fuel-calibrations"),
      ]);
      const [purchaseData, countData, calibrationData] = await Promise.all([
        purchaseResponse.json(),
        countResponse.json(),
        calibrationResponse.json(),
      ]);
      if (!purchaseResponse.ok) throw new Error(purchaseData.message || "Could not load fuel purchases.");
      if (!countResponse.ok) throw new Error(countData.message || "Could not load fuel stock counts.");
      if (!calibrationResponse.ok) throw new Error(calibrationData.message || "Could not load tank calibration charts.");
      setPurchases(purchaseData.purchases);
      setStock(purchaseData.stock);
      setBuyingRates(purchaseData.buyingPrice);
      setStockCounts(countData.stockCounts);
      const nextCalibrations: Record<FuelType, DipCalibrationPoint[] | null> = { MS: null, HSD: null };
      for (const calibration of calibrationData.calibrations as TankCalibration[]) {
        nextCalibrations[calibration.fuelType] = calibration.points;
      }
      setCalibrations(nextCalibrations);
      setCalibrationDrafts({
        MS: nextCalibrations.MS?.map(point => `${point.dipCm}=${point.litres}`).join("\n") || INITIAL_CALIBRATION_DRAFTS.MS,
        HSD: nextCalibrations.HSD?.map(point => `${point.dipCm}=${point.litres}`).join("\n") || INITIAL_CALIBRATION_DRAFTS.HSD,
      });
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

  function getDipEstimate(type: FuelType) {
    if (!dipCm[type].trim()) return null;
    const points = calibrations[type];
    if (!points) {
      return Number(dipCm[type]) === KNOWN_DIP_READINGS[type].dipCm
        ? KNOWN_DIP_READINGS[type].litres
        : null;
    }
    try {
      return calculateLitresFromDip(points, Number(dipCm[type]));
    } catch {
      return null;
    }
  }

  async function submitCount(event: FormEvent<HTMLFormElement>, type: FuelType) {
    event.preventDefault();
    setMessage("");
    setError("");
    const measuredDipCm = Number(dipCm[type]);
    if (!calibrations[type]) {
      setError(`Save the official ${type} tank dip chart before recording a measurement.`);
      return;
    }
    if (getDipEstimate(type) === null) {
      setError(`The ${type} dip must be within its saved calibration chart.`);
      return;
    }
    if (!countReasons[type].trim()) {
      setError("Add a reason or note for this physical tank count.");
      return;
    }
    setLoading(true);
    countKey.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/fuel-stock-counts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": countKey.current },
        body: JSON.stringify({
          fuelType: type,
          dateKey: countDateKey,
          dipCm: measuredDipCm,
          reason: countReasons[type],
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save physical fuel count.");
      countKey.current = null;
      const variance = Number(data.stockCount.varianceLitres);
      setCountReasons(current => ({ ...current, [type]: "" }));
      setMessage(`${type} dip ${formatLitres(data.stockCount.dipCm)} cm = ${formatLitres(data.stockCount.physicalLitres)} L. Stock reconciled; variance ${variance > 0 ? "+" : ""}${formatLitres(variance)} L.`);
      await refreshInventory();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save physical fuel count.");
    } finally {
      setLoading(false);
    }
  }

  async function saveCalibration(event: FormEvent<HTMLFormElement>, type: FuelType) {
    event.preventDefault();
    setMessage("");
    setError("");
    const points: DipCalibrationPoint[] = [];
    for (const [index, line] of calibrationDrafts[type].split(/\r?\n/).entries()) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const match = /^(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)$/.exec(trimmed);
      if (!match) {
        setError(`Calibration line ${index + 1} must use dip_cm=litres (for example 18.5=124.5).`);
        return;
      }
      points.push({ dipCm: Number(match[1]), litres: Number(match[2]) });
    }
    setLoading(true);
    try {
      const input: FuelTankCalibrationInput = { fuelType: type, points };
      const response = await fetch("/api/fuel-calibrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save tank calibration.");
      setCalibrations(current => ({ ...current, [type]: data.calibration.points }));
      setMessage(`${type} dip chart saved with ${data.calibration.points.length} calibration points.`);
      await refreshInventory();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save tank calibration.");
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

        <section className="app-card overflow-hidden">
          <div className="bg-[#062b70] px-5 py-4 text-white">
            <h3 className="font-bold">Tank Stock &amp; Dip Measurement</h3>
            <p className="mt-1 text-xs text-blue-100">Measure the tank dip; litres are calculated from the saved tank calibration chart.</p>
          </div>
          <div className="space-y-4 p-5">
            <label className="field-label">Measurement date
              <input required type="date" value={countDateKey} onChange={event => setCountDateKey(event.target.value)} className="mt-2 w-full" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["MS", "HSD"] as const).map(type => {
                const estimate = getDipEstimate(type);
                const chart = calibrations[type];
                const isPetrol = type === "MS";
                return (
                  <form
                    key={type}
                    onSubmit={event => void submitCount(event, type)}
                    className="overflow-hidden rounded-xl border border-slate-200"
                  >
                    <div className={`px-4 py-3 font-bold text-white ${isPetrol ? "bg-orange-500" : "bg-blue-600"}`}>
                      {isPetrol ? "Petrol (MS)" : "Diesel (HSD)"}
                    </div>
                    <div className="space-y-4 p-4">
                      <label className="field-label">Current level (cm)
                        <input
                          required
                          type="number"
                          min="0"
                          max="1000"
                          step="0.1"
                          value={dipCm[type]}
                          onChange={event => setDipCm(current => ({ ...current, [type]: event.target.value }))}
                          className="mt-2 w-full"
                        />
                      </label>
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Estimated stock from dip chart</p>
                        <p className="mt-1 text-xl font-bold">
                          {estimate === null
                            ? calibrations[type] ? "Dip outside calibrated range" : "Calibration required"
                            : `${estimate.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} L`}
                        </p>
                        {!chart && estimate !== null && (
                          <p className="mt-1 text-xs text-amber-800">Provided reference reading only; save the full chart to calculate other levels.</p>
                        )}
                        <p className="mt-2 text-xs text-slate-500">Book stock: {formatLitres(stock[type])} L</p>
                        {chart && (
                          <p className="mt-1 text-xs text-slate-500">
                            Chart capacity: {formatLitres(chart[chart.length - 1].litres)} L
                            {" · "}Full dip: {formatLitres(chart[chart.length - 1].dipCm)} cm
                          </p>
                        )}
                      </div>
                      <label className="field-label">Count note
                        <input
                          required
                          maxLength={500}
                          value={countReasons[type]}
                          onChange={event => setCountReasons(current => ({ ...current, [type]: event.target.value }))}
                          placeholder="Routine dip or variance explanation"
                          className="mt-2 w-full"
                        />
                      </label>
                      <button disabled={loading || !calibrations[type] || estimate === null} className="primary-button w-full">
                        {loading ? "Saving..." : "Save dip count"}
                      </button>
                    </div>
                  </form>
                );
              })}
            </div>
            <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-900">
              Image readings are prefilled: Petrol 18.5 cm = 124.50 L and Diesel 26 cm = 210.75 L. These exact readings are shown as references; recording other levels requires the owner&apos;s official chart.
            </p>
            {canManageCalibration ? (
              <details className="rounded-lg border border-slate-200 p-4">
                <summary className="cursor-pointer font-semibold">Configure official tank dip charts</summary>
                <p className="mt-2 text-xs text-slate-500">
                  Enter one chart point per line as <code>dip_cm=litres</code>. Include 0=0, intermediate chart points, and the full-tank point. More chart points give more accurate interpolation.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {(["MS", "HSD"] as const).map(type => (
                    <form key={type} onSubmit={event => void saveCalibration(event, type)} className="space-y-3">
                      <label className="field-label">{type === "MS" ? "Petrol (MS)" : "Diesel (HSD)"} calibration points
                        <textarea
                          required
                          rows={7}
                          value={calibrationDrafts[type]}
                          onChange={event => setCalibrationDrafts(current => ({ ...current, [type]: event.target.value }))}
                          className="mt-2 w-full font-mono text-sm"
                          placeholder={"0=0\n18.5=124.5\n..."}
                        />
                      </label>
                      <button disabled={loading} className="primary-button w-full">
                        {loading ? "Saving..." : `Save ${type} chart`}
                      </button>
                    </form>
                  ))}
                </div>
              </details>
            ) : (!calibrations.MS || !calibrations.HSD) && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                Ask the owner to configure the missing tank dip chart before recording accurate dip counts.
              </p>
            )}
          </div>
        </section>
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
          <h3 className="border-b p-4 font-bold">Recent tank dip counts</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Fuel</th><th className="p-3">Dip</th><th className="p-3">Book</th><th className="p-3">Measured</th><th className="p-3">Variance</th></tr></thead>
              <tbody>{stockCounts.map(count => (
                <tr key={count._id} className="border-t">
                  <td className="p-3">{count.dateKey}</td>
                  <td className="p-3">{count.fuelType}</td>
                  <td className="p-3">{count.dipCm == null ? "Manual" : `${formatLitres(count.dipCm)} cm`}</td>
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
