import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import Employee from "@/server/models/Employee";

export const dynamic = "force-dynamic";

export default async function SupervisorEmployees() {
  const user = await requireRole("supervisor");
  await connectDB();
  const employees = await Employee.find().sort({ name: 1 }).select("name contactNumber role joiningDate status");

  return (
    <DashboardShell role="supervisor" name={user.name}>
      <h1 className="page-title text-2xl font-bold">Employees</h1>
      <p className="mt-1 text-sm text-slate-500">Staff directory.</p>
      <div className="table-shell mt-6">
        <table>
          <thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>Joining date</th><th>Status</th></tr></thead>
          <tbody>{employees.map(employee => (
            <tr key={employee._id.toString()}>
              <td className="font-bold">{employee.name}</td>
              <td>{employee.contactNumber}</td>
              <td>{employee.role}</td>
              <td>{employee.joiningDate.toLocaleDateString("en-IN")}</td>
              <td>{employee.status}</td>
            </tr>
          ))}</tbody>
        </table>
        {employees.length === 0 && <p className="p-6 text-sm text-slate-400">No employees recorded.</p>}
      </div>
    </DashboardShell>
  );
}
