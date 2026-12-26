import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import UserManagement from "@/features/users/components/UserManagement";

export default async function UsersPage() {
  const user = await requireRole("owner");
  return <DashboardShell role="owner" name={user.name}><h1 className="text-2xl font-bold">User management</h1><p className="mt-1 text-sm text-slate-500">Create, activate or deactivate supervisor accounts.</p><div className="mt-6"><UserManagement /></div></DashboardShell>;
}
