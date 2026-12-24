import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import PumpSettings from "@/server/models/PumpSettings";
import { Fuel } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SupervisorFuelPage() {
  const user = await requireRole("supervisor");
  await connectDB();
  const settings = await PumpSettings.findOne({ key: "main" }).select("msPricePaise hsdPricePaise");
  const fuels = [
    { label: "MS (Petrol)", price: settings?.msPricePaise ?? 0, style: "bg-blue-100 text-blue-600" },
    { label: "HSD (Diesel)", price: settings?.hsdPricePaise ?? 0, style: "bg-orange-100 text-orange-600" },
  ];

  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="page-title text-2xl font-bold">Fuel Management</h1>
      <p className="mt-1 text-sm text-slate-500">Current fuel prices set by the owner.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {fuels.map(fuel => (
          <section key={fuel.label} className="app-card p-6">
            <span className={`grid h-12 w-12 place-items-center rounded-xl ${fuel.style}`}><Fuel /></span>
            <h2 className="mt-4 font-bold">{fuel.label}</h2>
            <p className="mt-3 text-3xl font-bold">₹{(fuel.price / 100).toFixed(2)}</p>
            <p className="text-xs text-slate-400">per litre</p>
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}
