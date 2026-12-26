import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import StaffManagement from "@/features/employees/components/StaffManagement";
import connectDB from "@/server/db/mongodb";
import SalaryRecord from "@/server/models/SalaryRecord";

export const dynamic = "force-dynamic";

export default async function SupervisorStaffPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const user = await requireRole("supervisor");
  await connectDB();
  const tab = (await searchParams).tab;
  const initialTab = tab === "attendance" || tab === "salaries" ? tab : "employees";
  const records = await SalaryRecord.find().sort({ month: -1, createdAt: -1 }).limit(200).lean();
  const initialSalaryRecords = records.map(record => ({
    _id: record._id.toString(),
    employeeName: record.employeeName,
    month: record.month,
    salaryAmountPaise: record.salaryAmountPaise,
    paidAmountPaise: record.paidAmountPaise,
    pendingAmountPaise: record.pendingAmountPaise,
    paymentMethod: record.paymentMethod,
  }));

  return (
    <DashboardShell role="supervisor" name={user.name}>
      <StaffManagement role="supervisor" name={user.name} initialTab={initialTab} initialSalaryRecords={initialSalaryRecords} />
    </DashboardShell>
  );
}
