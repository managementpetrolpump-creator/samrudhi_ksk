import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import DepositForm from "@/features/deposits/components/DepositForm";

export default async function DepositsPage() {
  const user = await requireRole("supervisor");
  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="page-title text-2xl font-bold">Bank deposits</h1>
      <p className="mt-1 text-sm text-slate-500">Record money deposited into the pump bank account.</p>
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-bold text-slate-800">New deposit</h2>
        <DepositForm />
      </div>
    </DashboardShell>
  );
}
