import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import BankDeposit from "@/server/models/BankDeposit";
import { money } from "@/lib/format";

export const dynamic = "force-dynamic";
export default async function OwnerDepositsPage() {
  const user = await requireRole("owner");
  await connectDB();
  const deposits = await BankDeposit.find().sort({ depositDate: -1 }).limit(200).lean();
  return <DashboardShell role="owner" name={user.name}><h1 className="text-2xl font-bold">Bank deposits</h1><div className="mt-6 overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Record date","Deposit date","Source","Bank","Reference","Amount"].map(x=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{deposits.map(d=><tr key={d._id.toString()} className="border-t"><td className="px-4 py-3">{d.dateKey}</td><td className="px-4 py-3">{new Date(d.depositDate).toLocaleDateString("en-IN")}</td><td className="px-4 py-3 capitalize">{d.source}</td><td className="px-4 py-3">{d.bankName}</td><td className="px-4 py-3">{d.referenceNumber || "-"}</td><td className="px-4 py-3">{money(d.amountPaise/100)}</td></tr>)}</tbody></table>{deposits.length===0 && <p className="p-6 text-slate-500">No deposits recorded.</p>}</div></DashboardShell>;
}
