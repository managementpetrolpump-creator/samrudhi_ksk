import { requireRole } from "@/server/auth";
import EmployeeManagement from "@/features/employees/components/EmployeeManagement";

export default async function EmployeesPage() {
  const user = await requireRole("owner");
  return <EmployeeManagement ownerName={user.name} />;
}
