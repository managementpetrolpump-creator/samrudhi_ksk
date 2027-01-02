import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import ReportView from "@/features/reports/components/ReportView";

export default async function SupervisorReportsPage() {
  const user = await requireRole("supervisor");
  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="text-2xl font-bold">Reports</h1>
      <p className="mt-1 text-sm text-slate-500">Review profit/loss, fuel sales, inventory purchases, commissions, and expenses for a date range.</p>
      <div className="mt-6"><ReportView /></div>
    </DashboardShell>
  );
}
