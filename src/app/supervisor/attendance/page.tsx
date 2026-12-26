import { redirect } from "next/navigation";

export default function SupervisorAttendancePage() {
  redirect("/supervisor/staff?tab=attendance");
}
