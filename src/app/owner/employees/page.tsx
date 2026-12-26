import { redirect } from "next/navigation";

export default function EmployeesPage() {
  redirect("/owner/staff?tab=employees");
}
