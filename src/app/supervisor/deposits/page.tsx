import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import DepositForm from "@/features/deposits/components/DepositForm";

export default async function DepositsPage() {
  const user = await requireRole("supervisor");
  return <DashboardShell role="supervisor" name={user.name}><h1 className="text-2xl font-bold">Bank deposits</h1><p className="mt-1 text-sm text-slate-500">Add multiple deposits against a submitted daily record.</p><div className="mt-6"><DepositForm /></div></DashboardShell>;
}
