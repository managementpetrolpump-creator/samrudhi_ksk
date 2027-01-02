"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  fuelInventoryOpeningResponseSchema,
  fuelInventoryOpeningSchema,
} from "@/features/reports/schemas/inventory-opening";

export default function FuelInventoryOpeningForm({ onSaved }: { onSaved: () => void }) {
  const [dateKey, setDateKey] = useState("");
  const [msLitres, setMsLitres] = useState("");
  const [msValue, setMsValue] = useState("");
  const [hsdLitres, setHsdLitres] = useState("");
  const [hsdValue, setHsdValue] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/reports/inventory-opening")
      .then(async response => {
        const result: unknown = await response.json();
        if (!response.ok) {
          const errorMessage = typeof result === "object" && result !== null && "message" in result
            ? String(result.message)
            : "Unable to load opening inventory.";
          throw new Error(errorMessage);
        }
        const parsed = fuelInventoryOpeningResponseSchema.safeParse(result);
        if (!parsed.success) throw new Error("The opening inventory response was invalid.");
        if (cancelled || !parsed.data.openingInventory) return;
        const opening = parsed.data.openingInventory;
        setDateKey(opening.dateKey);
        setMsLitres(String(opening.msOpeningLitres));
        setMsValue((opening.msOpeningValuePaise / 100).toFixed(2));
        setHsdLitres(String(opening.hsdOpeningLitres));
        setHsdValue((opening.hsdOpeningValuePaise / 100).toFixed(2));
        setNote(opening.note);
      })
      .catch(loadError => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Unable to load opening inventory.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const parsed = fuelInventoryOpeningSchema.safeParse({
      dateKey,
      MS: { litres: Number(msLitres), value: Number(msValue) },
      HSD: { litres: Number(hsdLitres), value: Number(hsdValue) },
      note,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter valid opening stock values.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/reports/inventory-opening", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const errorMessage = typeof result === "object" && result !== null && "message" in result
          ? String(result.message)
          : "Unable to save opening inventory.";
        throw new Error(errorMessage);
      }
      setMessage("Opening stock valuation saved. Profit/loss reports will use this audited value.");
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save opening inventory.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={event => void save(event)} className="app-card space-y-4 p-5">
      <div>
        <h2 className="font-bold text-slate-800">Opening fuel inventory valuation</h2>
        <p className="mt-1 text-sm text-slate-500">
          Enter the stock and total value at the start of the date. This is a reporting baseline; it does not change live tank stock.
          Reports use moving weighted-average cost and require dates on or after this baseline.
        </p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="field-label">Valuation date
          <input type="date" required value={dateKey} onChange={event => setDateKey(event.target.value)} className="field-control" />
        </label>
        <label className="field-label">Petrol opening stock (L)
          <input type="number" min="0" max="1000000" step="0.001" required value={msLitres} onChange={event => setMsLitres(event.target.value)} placeholder="0.000" className="field-control" />
        </label>
        <label className="field-label">Petrol total stock value (₹)
          <input type="number" min="0" max="1000000000" step="0.01" required value={msValue} onChange={event => setMsValue(event.target.value)} placeholder="0.00" className="field-control" />
        </label>
        <label className="field-label">Diesel opening stock (L)
          <input type="number" min="0" max="1000000" step="0.001" required value={hsdLitres} onChange={event => setHsdLitres(event.target.value)} placeholder="0.000" className="field-control" />
        </label>
        <label className="field-label">Diesel total stock value (₹)
          <input type="number" min="0" max="1000000000" step="0.01" required value={hsdValue} onChange={event => setHsdValue(event.target.value)} placeholder="0.00" className="field-control" />
        </label>
        <label className="field-label">Note
          <input required maxLength={500} value={note} onChange={event => setNote(event.target.value)} placeholder="Stock valuation source" className="field-control" />
        </label>
      </div>
      <button type="submit" disabled={loading || saving} className="primary-button disabled:opacity-60">
        {loading ? "Loading valuation..." : saving ? "Saving..." : "Save opening stock valuation"}
      </button>
    </form>
  );
}
