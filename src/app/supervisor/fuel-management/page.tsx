import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import PumpSettings from "@/server/models/PumpSettings";
import FuelPriceForm from "@/features/fuel/components/FuelPriceForm";
import FuelInventoryManager from "@/features/fuel/components/FuelInventoryManager";

export const dynamic = "force-dynamic";

export default async function SupervisorFuelPage() {
  const user = await requireRole("supervisor");
  await connectDB();
  const settings = await PumpSettings.findOne({ key: "main" }).select("msPricePaise hsdPricePaise msBuyingPricePaise hsdBuyingPricePaise msStockLitres hsdStockLitres");
  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="page-title text-2xl font-bold">Fuel Management</h1>
      <p className="mt-1 text-sm text-slate-500">Set Petrol and Diesel buying and selling prices. Changes apply to the pump for both owner and supervisor.</p>
      <FuelPriceForm
        initialMS={(settings?.msPricePaise ?? 0) / 100}
        initialHSD={(settings?.hsdPricePaise ?? 0) / 100}
        initialMSBuyingPrice={(settings?.msBuyingPricePaise ?? 0) / 100}
        initialHSDBuyingPrice={(settings?.hsdBuyingPricePaise ?? 0) / 100}
      />
      <FuelInventoryManager
        initialMSStock={settings?.msStockLitres ?? 0}
        initialHSDStock={settings?.hsdStockLitres ?? 0}
        initialMSBuyingPrice={(settings?.msBuyingPricePaise ?? 0) / 100}
        initialHSDBuyingPrice={(settings?.hsdBuyingPricePaise ?? 0) / 100}
        canManageCalibration={false}
      />
    </DashboardShell>
  );
}
