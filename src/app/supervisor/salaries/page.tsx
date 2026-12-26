import { redirect } from "next/navigation";

export default function SupervisorSalariesPage() {
  redirect("/supervisor/staff?tab=salaries");
}
