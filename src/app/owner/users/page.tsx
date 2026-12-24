import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import UserCreateForm from "@/features/users/components/UserCreateForm";

export default async function UsersPage() {
  const user = await requireRole("owner");
  return <DashboardShell role="owner" name={user.name}><h1 className="text-2xl font-bold">User management</h1><p className="mt-1 text-sm text-slate-500">Create or activate a supervisor account.</p><div className="mt-6"><UserCreateForm /></div></DashboardShell>;
}
