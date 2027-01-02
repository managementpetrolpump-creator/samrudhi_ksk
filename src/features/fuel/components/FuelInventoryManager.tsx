"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { DipCalibrationPoint } from "@/lib/calculations";
import { calculateLitresFromDip, IOCL_20KL_TANK_CHART } from "@/lib/calculations";
import { fuelTankCalibrationSchema, type FuelType } from "@/features/fuel/schemas/inventory";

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
  source: "custom" | "iocl-20kl-default";
};

const INITIAL_DIP_CM: Record<FuelType, string> = { MS: "", HSD: "" };
const INITIAL_CALIBRATION_DRAFT = IOCL_20KL_TANK_CHART
  .map(point => `${point.dipCm}=${point.litres}`)
  .join("\n");
const INITIAL_CALIBRATION_DRAFTS: Record<FuelType, string> = {
  MS: INITIAL_CALIBRATION_DRAFT,
  HSD: INITIAL_CALIBRATION_DRAFT,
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
  const [calibrationSources, setCalibrationSources] = useState<Record<FuelType, TankCalibration["source"]>>({
    MS: "iocl-20kl-default",
    HSD: "iocl-20kl-default",
  });
  const [calibrationDrafts, setCalibrationDrafts] = useState(INITIAL_CALIBRATION_DRAFTS);
  const [calibrationEditorOpen, setCalibrationEditorOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const purchaseKey = useRef<string | null>(null);
  const countKey = useRef<string | null>(null);
  const initialInventoryLoaded = useRef(false);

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
      const nextCalibrations: Record<FuelType, DipCalibrationPoint[] | null> = {
        MS: IOCL_20KL_TANK_CHART,
        HSD: IOCL_20KL_TANK_CHART,
      };
      const nextCalibrationSources: Record<FuelType, TankCalibration["source"]> = {
        MS: "iocl-20kl-default",
        HSD: "iocl-20kl-default",
      };
      for (const calibration of calibrationData.calibrations as TankCalibration[]) {
        nextCalibrations[calibration.fuelType] = calibration.points;
        nextCalibrationSources[calibration.fuelType] = calibration.source;
      }
      setCalibrations(nextCalibrations);
      setCalibrationSources(nextCalibrationSources);
      if (!initialInventoryLoaded.current) {
        setCalibrationEditorOpen(!nextCalibrations.MS || !nextCalibrations.HSD);
        initialInventoryLoaded.current = true;
      }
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
    if (!points) return null;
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
      setError(`The ${type} dip chart is still loading. Try again in a moment.`);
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
      const match = /^(\d+(?:\.\d+)?)(?:\s*=\s*|\s*,\s*|\s+)(\d+(?:\.\d+)?)$/.exec(trimmed);
      if (!match) {
        setError(`Chart line ${index + 1} must contain dip cm and litres, such as 18.5=124.5 or two tab-separated values.`);
        return;
      }
      points.push({ dipCm: Number(match[1]), litres: Number(match[2]) });
    }
    if (points.length < 3) {
      setError(`Add at least three ${type} chart points: 0=0, an intermediate reading, and the full-tank reading.`);
      return;
    }
    const parsedInput = fuelTankCalibrationSchema.safeParse({ fuelType: type, points });
    if (!parsedInput.success) {
      setError(parsedInput.error.issues[0]?.message || "Enter at least three valid, ordered chart points, including the full-tank point.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/fuel-calibrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsedInput.data),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save tank calibration.");
      setCalibrations(current => ({ ...current, [type]: data.calibration.points }));
      setCalibrationSources(current => ({ ...current, [type]: "custom" }));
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
          <div className="bg-[#003b71] px-5 py-4 text-white">
            <h3 className="font-bold">Tank Stock &amp; Dip Measurement</h3>
            <p className="mt-1 text-xs text-blue-100">Enter the dip in centimetres; litres update using the provided IOCL 20 KL chart.</p>
          </div>
          <div className="space-y-4 p-5">
            <label className="field-label">Measurement date
              <input required type="date" value={countDateKey} onChange={event => setCountDateKey(event.target.value)} className="mt-2 w-full" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["MS", "HSD"] as const).map(type => {
                const estimate = getDipEstimate(type);
                const chart = calibrations[type];
                const estimatedVariance = estimate === null ? null : Math.round((estimate - stock[type]) * 1000) / 1000;
                const isPetrol = type === "MS";
                return (
                  <form
                    key={type}
                    onSubmit={event => void submitCount(event, type)}
                    className="overflow-hidden rounded-xl border border-slate-200"
                  >
                    <div className={`flex items-center justify-between gap-2 px-4 py-3 font-bold text-white ${isPetrol ? "bg-orange-500" : "bg-blue-600"}`}>
                      <span>{isPetrol ? "Petrol (MS)" : "Diesel (HSD)"}</span>
                      <span className="rounded-full bg-white/20 px-2 py-1 text-[10px] font-semibold">
                        {chart ? calibrationSources[type] === "custom" ? "Custom chart" : "IOCL 20 KL chart" : "Loading chart"}
                      </span>
                    </div>
                    <div className="space-y-4 p-4">
                      <label className="field-label">Measured dip (cm)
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
                        <span className="mt-1 block text-xs font-normal text-slate-500">Litres update as you change this value.</span>
                      </label>
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Estimated physical stock</p>
                        <p aria-live="polite" className="mt-1 text-xl font-bold">
                          {estimate === null
                            ? dipCm[type].trim() ? "Dip outside chart range" : "Enter measured dip"
                            : `${estimate.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} L`}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">Current book stock: {formatLitres(stock[type])} L</p>
                        {estimatedVariance !== null && (
                          <p className={`mt-1 text-xs font-semibold ${estimatedVariance < 0 ? "text-red-700" : estimatedVariance > 0 ? "text-green-700" : "text-slate-500"}`}>
                            Estimated variance: {estimatedVariance > 0 ? "+" : ""}{formatLitres(estimatedVariance)} L
                          </p>
                        )}
                        {chart && (
                          <p className="mt-1 text-xs text-slate-500">
                            Chart capacity: {formatLitres(chart[chart.length - 1].litres)} L
                            {" · "}Full dip: {formatLitres(chart[chart.length - 1].dipCm)} cm
                          </p>
                        )}
                      </div>
                      <label className="field-label">Count note (required)
                        <input
                          aria-required="true"
                          maxLength={500}
                          value={countReasons[type]}
                          onChange={event => setCountReasons(current => ({ ...current, [type]: event.target.value }))}
                          placeholder="Routine dip or variance explanation"
                          className="mt-2 w-full"
                        />
                      </label>
                      <button disabled={loading || estimate === null} className="primary-button w-full">
                        {loading ? "Saving..." : "Save dip count"}
                      </button>
                    </div>
                  </form>
                );
              })}
            </div>
            <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-900">
              The provided IOCL 20 KL chart is ready for both fuels. Enter a dip to see the calculated litres, then add a note and save to reconcile stock.
            </p>
            {canManageCalibration ? (
              <div className="rounded-lg border border-slate-200 p-4">
                <button
                  type="button"
                  aria-expanded={calibrationEditorOpen}
                  onClick={() => setCalibrationEditorOpen(open => !open)}
                  className="flex w-full items-center justify-between gap-3 text-left font-semibold"
                >
                  <span>{calibrationEditorOpen ? "Hide tank chart setup" : "Set up or edit tank charts"}</span>
                  <span aria-hidden="true">{calibrationEditorOpen ? "−" : "+"}</span>
                </button>
                {calibrationEditorOpen && (
                  <>
                    <p className="mt-2 text-xs text-slate-600">
                      The provided IOCL 20 KL chart is loaded for both fuels. Replace it only if a tank uses a different official chart. To replace it, paste two spreadsheet data columns without headers, or enter <code>dip_cm=litres</code> per line.
                    </p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {(["MS", "HSD"] as const).map(type => (
                        <form key={type} onSubmit={event => void saveCalibration(event, type)} className="space-y-3">
                          <label className="field-label">{type === "MS" ? "Petrol (MS)" : "Diesel (HSD)"} chart points
                            <textarea
                              required
                              rows={7}
                              value={calibrationDrafts[type]}
                              onChange={event => setCalibrationDrafts(current => ({ ...current, [type]: event.target.value }))}
                              className="mt-2 w-full font-mono text-sm"
                              placeholder={"0=0\n10=250\n20=700\n..."}
                            />
                          </label>
                          <button disabled={loading} className="primary-button w-full">
                            {loading ? "Saving..." : `Save ${type} chart`}
                          </button>
                        </form>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (!calibrations.MS || !calibrations.HSD) && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                Ask an owner or supervisor to configure the missing tank dip chart before recording accurate dip counts.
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
