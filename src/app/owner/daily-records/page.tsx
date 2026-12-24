import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import DailyRecord from "@/server/models/DailyRecord";
import { money } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DailyRecordsPage() {
  const user = await requireRole("owner");
  await connectDB();
  const records = await DailyRecord.find().sort({ dateKey: -1 }).limit(100).lean();
  return <DashboardShell role="owner" name={user.name}>
    <h1 className="text-2xl font-bold">Daily records</h1><p className="mt-1 text-sm text-slate-500">Latest 100 submitted daily closings.</p>
    <div className="mt-6 overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr>{["Date","MS litres","HSD litres","Fuel sales","Cash","Online","Counter closing"].map(x => <th key={x} className="whitespace-nowrap px-4 py-3">{x}</th>)}</tr></thead><tbody>{records.map(r => <tr key={r._id.toString()} className="border-t"><td className="px-4 py-3">{r.dateKey}</td><td className="px-4 py-3">{r.readings.MS.litresSold}</td><td className="px-4 py-3">{r.readings.HSD.litresSold}</td><td className="px-4 py-3">{money(r.totalFuelSalesPaise/100)}</td><td className="px-4 py-3">{money(r.cashCollectionPaise/100)}</td><td className="px-4 py-3">{money(r.onlineCollectionPaise/100)}</td><td className="px-4 py-3">{money(r.closingCounterCashPaise/100)}</td></tr>)}</tbody></table>{records.length === 0 && <p className="p-6 text-slate-500">No records yet.</p>}</div>
  </DashboardShell>;
}
