import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import AuditLog, { AUDIT_ACTIVITY_FILTER } from "@/server/models/AuditLog";

export const dynamic="force-dynamic";
export default async function AuditPage(){
 const user=await requireRole("owner");await connectDB();const logs=await AuditLog.find(AUDIT_ACTIVITY_FILTER).sort({createdAt:-1}).limit(200).lean();
 return <DashboardShell role="owner" name={user.name}><h1 className="text-2xl font-bold">Audit history</h1><div className="mt-6 overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Time</th><th className="p-3">Action</th><th className="p-3">Record type</th><th className="p-3">Reason</th></tr></thead><tbody>{logs.map(l=><tr key={l._id.toString()} className="border-t"><td className="p-3">{l.createdAt?.toLocaleString("en-IN") ?? "-"}</td><td className="p-3">{l.action}</td><td className="p-3">{l.recordType}</td><td className="p-3">{l.reason||"-"}</td></tr>)}</tbody></table>{logs.length===0&&<p className="p-5 text-slate-500">No audit events recorded yet.</p>}</div></DashboardShell>;
}
