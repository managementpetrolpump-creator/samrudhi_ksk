import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import { UserCircle } from "lucide-react";

export default async function SupervisorProfilePage() {
  const user = await requireRole("supervisor");
  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="text-2xl font-bold">My Profile</h1>
      <p className="mt-1 text-sm text-slate-500">Your supervisor account details.</p>
      <section className="app-card mt-6 max-w-xl p-6">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-[#fff2e8] text-[#003b71]"><UserCircle className="h-9 w-9" /></span>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs font-bold text-slate-400">Name</dt><dd className="mt-1 font-bold">{user.name}</dd></div>
          <div><dt className="text-xs font-bold text-slate-400">Username</dt><dd className="mt-1 font-bold">{user.username}</dd></div>
          <div><dt className="text-xs font-bold text-slate-400">Role</dt><dd className="mt-1 font-bold capitalize">{user.role}</dd></div>
          <div><dt className="text-xs font-bold text-slate-400">Timezone</dt><dd className="mt-1 font-bold">Asia/Kolkata</dd></div>
        </dl>
      </section>
    </DashboardShell>
  );
}
