import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import SalaryForm from "@/features/salaries/components/SalaryForm";
import connectDB from "@/server/db/mongodb";
import SalaryRecord from "@/server/models/SalaryRecord";
import { money } from "@/lib/format";

export const dynamic = "force-dynamic";
export default async function SalariesPage() {
  const user = await requireRole("owner");
  await connectDB();
  const records = await SalaryRecord.find().sort({ month: -1 }).limit(200).lean();
  return <DashboardShell role="owner" name={user.name}><h1 className="text-2xl font-bold">Salary records</h1><p className="mt-1 text-sm text-slate-500">Owner-only employee salary register.</p><div className="mt-6"><SalaryForm /></div><div className="mt-6 overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Employee","Month","Salary","Paid","Pending","Method"].map(x=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{records.map(r=><tr key={r._id.toString()} className="border-t"><td className="px-4 py-3">{r.employeeName}</td><td className="px-4 py-3">{r.month}</td><td className="px-4 py-3">{money(r.salaryAmountPaise/100)}</td><td className="px-4 py-3">{money(r.paidAmountPaise/100)}</td><td className="px-4 py-3">{money(r.pendingAmountPaise/100)}</td><td className="px-4 py-3 capitalize">{r.paymentMethod}</td></tr>)}</tbody></table></div></DashboardShell>;
}
