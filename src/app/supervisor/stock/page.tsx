import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import PumpSettings from "@/server/models/PumpSettings";
import { Fuel } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SupervisorStock() {
  const user = await requireRole("supervisor");
  await connectDB();
  const settings = await PumpSettings.findOne({ key: "main" }).select("msPricePaise hsdPricePaise msStockLitres hsdStockLitres msDensity hsdDensity updatedAt");
  const fuels = [
    { label: "MS (Petrol)", price: settings?.msPricePaise ?? 0, stock: settings?.msStockLitres ?? 0, density: settings?.msDensity ?? 743.3, color: "text-blue-600 bg-blue-100" },
    { label: "HSD (Diesel)", price: settings?.hsdPricePaise ?? 0, stock: settings?.hsdStockLitres ?? 0, density: settings?.hsdDensity ?? 840.2, color: "text-orange-600 bg-orange-100" },
  ];

  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="page-title text-2xl font-bold">Stock & Price</h1>
      <p className="mt-1 text-sm text-slate-500">Fuel prices and configured stock set by the owner.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {fuels.map(fuel => (
          <section className="app-card p-6" key={fuel.label}>
            <Fuel className={`h-8 w-8 ${fuel.color.split(" ")[0]}`} />
            <h2 className="mt-4 font-bold">{fuel.label}</h2>
            <p className="mt-3 text-2xl font-bold">₹{(fuel.price / 100).toFixed(2)}/L</p>
            <p className="mt-2 text-sm font-semibold text-slate-600">Available stock: {fuel.stock.toLocaleString("en-IN")} L</p>
            <p className="mt-1 text-xs text-slate-400">Density: {fuel.density.toFixed(1)} kg/m3</p>
            <p className="mt-1 text-xs text-slate-400">Price updated: {settings?.updatedAt ? settings.updatedAt.toLocaleDateString("en-IN") : "Not updated"}</p>
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}
