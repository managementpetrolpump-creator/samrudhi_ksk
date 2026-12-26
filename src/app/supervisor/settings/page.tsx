import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import PumpSettings from "@/server/models/PumpSettings";
import connectDB from "@/server/db/mongodb";
import BusinessSettingsForm from "@/features/settings/components/BusinessSettingsForm";

export const dynamic = "force-dynamic";

export default async function SupervisorSettingsPage() {
  const user = await requireRole("supervisor");
  await connectDB();
  const settings = await PumpSettings.findOne({ key: "main" }).select("businessName businessAddress timezone").lean();

  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="mt-1 text-sm text-slate-500">Update the shared petrol pump business settings.</p>
      <BusinessSettingsForm initialSettings={{
        businessName: settings?.businessName || "Samrudhi KSK",
        businessAddress: settings?.businessAddress || "",
        timezone: settings?.timezone || "Asia/Kolkata",
      }} />
    </DashboardShell>
  );
}
