import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import ExpenseLedger from "@/features/expenses/components/ExpenseLedger";
import { ReceiptIndianRupee } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SupervisorExpensesPage() {
  const user = await requireRole("supervisor");
  return (
    <DashboardShell role="supervisor" name={user.name}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#003b71] text-white shadow-sm"><ReceiptIndianRupee className="h-6 w-6" /></span>
        <div><h1 className="text-2xl font-bold">Daily Expenses & Party Balances</h1><p className="mt-1 text-sm text-slate-500">Record expenses, track party outstanding balances and update later payments.</p></div>
      </div>
      <div className="mt-6"><ExpenseLedger /></div>
    </DashboardShell>
  );
}
