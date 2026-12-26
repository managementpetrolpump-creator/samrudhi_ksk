import { redirect } from "next/navigation";

export default function SupervisorEmployees() {
  redirect("/supervisor/staff?tab=employees");
}
