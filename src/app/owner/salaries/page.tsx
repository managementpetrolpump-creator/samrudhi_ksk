import { redirect } from "next/navigation";

export default function SalariesPage() {
  redirect("/owner/staff?tab=salaries");
}
