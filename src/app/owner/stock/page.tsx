import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import PumpSettings from "@/server/models/PumpSettings";
import { Fuel } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StockPage() {
  const user = await requireRole("owner");
  await connectDB();
  const settings = await PumpSettings.findOne({ key: "main" }).select("msPricePaise hsdPricePaise msStockLitres hsdStockLitres msDensity hsdDensity updatedAt");
  const fuels = [
    { label: "MS (Petrol)", price: settings?.msPricePaise ?? 0, stock: settings?.msStockLitres ?? 0, density: settings?.msDensity ?? 743.3, color: "bg-blue-100 text-blue-600" },
    { label: "HSD (Diesel)", price: settings?.hsdPricePaise ?? 0, stock: settings?.hsdStockLitres ?? 0, density: settings?.hsdDensity ?? 840.2, color: "bg-orange-100 text-orange-600" },
  ];

  return (
    <DashboardShell role="owner" name={user.name}>
      <h1 className="page-title text-2xl font-bold">Stock & Price</h1>
      <p className="mt-1 text-sm text-slate-500">Fuel prices and configured meter settings.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {fuels.map(fuel => (
          <section className="app-card p-6" key={fuel.label}>
            <span className={`grid h-12 w-12 place-items-center rounded-xl ${fuel.color}`}><Fuel /></span>
            <h2 className="mt-4 font-bold">{fuel.label}</h2>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-400">Selling price</p><p className="mt-1 text-xl font-bold">₹{(fuel.price / 100).toFixed(2)}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-400">Available stock</p><p className="mt-1 text-xl font-bold">{fuel.stock.toLocaleString("en-IN")} L</p></div>
            </div>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Density: <b className="text-slate-700">{fuel.density.toFixed(1)} kg/m3</b></p>
            <p className="mt-3 text-xs text-slate-400">Price updated: {settings?.updatedAt ? settings.updatedAt.toLocaleDateString("en-IN") : "Not updated"}</p>
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}
