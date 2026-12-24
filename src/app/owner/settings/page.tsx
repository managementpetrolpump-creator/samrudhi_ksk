import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import BusinessSettingsForm from "@/features/settings/components/BusinessSettingsForm";
import connectDB from "@/server/db/mongodb";
import PumpSettings from "@/server/models/PumpSettings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireRole("owner");
  await connectDB();
  const settings = await PumpSettings.findOne({ key: "main" }).select("businessName businessAddress timezone");

  return (
    <DashboardShell role="owner" name={user.name}>
      <h1 className="page-title text-2xl font-bold">Settings</h1>
      <BusinessSettingsForm initialSettings={{
        businessName: settings?.businessName || "Samrudhi KSK",
        businessAddress: settings?.businessAddress || "",
        timezone: settings?.timezone || "Asia/Kolkata",
      }} />
    </DashboardShell>
  );
}
