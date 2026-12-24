import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import DailyEntryForm from "@/features/daily-records/components/DailyEntryForm";

export default async function DailyEntryPage() {
  const user = await requireRole("supervisor");
  return <DashboardShell role="supervisor" name={user.name}>
    <h1 className="text-2xl font-bold">Daily fuel entry</h1>
    <p className="mt-1 text-sm text-slate-500">Enter closing meter readings, selling prices and collections.</p>
    <div className="mt-6"><DailyEntryForm /></div>
  </DashboardShell>;
}
