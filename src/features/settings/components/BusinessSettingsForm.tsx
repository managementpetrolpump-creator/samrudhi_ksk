"use client";

import { FormEvent, useState } from "react";

type Settings = { businessName: string; businessAddress: string; timezone: string };

export default function BusinessSettingsForm({ initialSettings }: { initialSettings: Settings }) {
  const [settings, setSettings] = useState(initialSettings);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save settings.");
      setMessage("Business settings saved successfully.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save settings.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="app-card mt-6 max-w-3xl p-6">
      <h2 className="font-bold">Petrol pump information</h2>
      <div className="form-grid two mt-5">
        <label className="field-label">Business name
          <input required maxLength={100} className="field-control" value={settings.businessName} onChange={event => setSettings({ ...settings, businessName: event.target.value })} />
        </label>
        <label className="field-label">Time zone
          <input required maxLength={100} list="timezone-options" className="field-control" value={settings.timezone} onChange={event => setSettings({ ...settings, timezone: event.target.value })} />
          <datalist id="timezone-options">
            <option value="UTC" />
            <option value="Asia/Dubai" />
            <option value="Asia/Kolkata" />
          </datalist>
        </label>
        <label className="field-label md:col-span-2">Address
          <textarea maxLength={300} className="field-control" rows={3} value={settings.businessAddress} onChange={event => setSettings({ ...settings, businessAddress: event.target.value })} />
        </label>
      </div>
      {message && <p role="status" className="mt-4 text-sm text-green-700">{message}</p>}
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      <button disabled={loading} className="primary-button mt-5">{loading ? "Saving..." : "Save settings"}</button>
    </form>
  );
}
