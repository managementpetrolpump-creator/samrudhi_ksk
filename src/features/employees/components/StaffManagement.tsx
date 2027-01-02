"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Users, WalletCards } from "lucide-react";
import { money } from "@/lib/format";
import EmployeeManagement from "@/features/employees/components/EmployeeManagement";
import SalaryForm from "@/features/salaries/components/SalaryForm";

type StaffTab = "employees" | "attendance" | "salaries";

type Employee = {
  _id: string;
  name: string;
  contactNumber: string;
  role: string;
  joiningDate: string;
  status: "active" | "inactive";
};

type SalaryRecord = {
  _id: string;
  employeeName: string;
  month: string;
  salaryAmountPaise: number;
  paidAmountPaise: number;
  pendingAmountPaise: number;
  paymentMethod: "cash" | "online";
};

type AttendanceRecord = {
  employeeId: string;
  dateKey: string;
  status: "present" | "absent";
};

export default function StaffManagement({
  role,
  name,
  initialTab,
  initialSalaryRecords,
}: {
  role: "owner" | "supervisor";
  name: string;
  initialTab: StaffTab;
  initialSalaryRecords: SalaryRecord[];
}) {
  const [tab, setTab] = useState<StaffTab>(initialTab);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [salaryRecords, setSalaryRecords] = useState<SalaryRecord[]>(initialSalaryRecords);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [error, setError] = useState("");

  async function loadSalaryRecords() {
    try {
      const response = await fetch("/api/salaries");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load salary records.");
      setSalaryRecords(data.records ?? []);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load salary records.");
    }
  }

  async function loadAttendance() {
    try {
      const response = await fetch("/api/attendance");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load attendance.");
      setAttendanceRecords(data.records ?? []);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load attendance.");
    }
  }

  async function markPresent(employeeId: string) {
    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, dateKey: today, status: "present" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not mark attendance.");
      await loadAttendance();
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : "Could not mark attendance.");
    }
  }

  useEffect(() => {
    const loadOnMount = async () => {
      try {
        const [employeeResponse, salaryResponse, attendanceResponse] = await Promise.all([
          fetch("/api/employees"),
          fetch("/api/salaries"),
          fetch("/api/attendance"),
        ]);
        const [employeeData, salaryData, attendanceData] = await Promise.all([
          employeeResponse.json(),
          salaryResponse.json(),
          attendanceResponse.json(),
        ]);
        if (!employeeResponse.ok) throw new Error(employeeData.message || "Could not load employees.");
        if (!salaryResponse.ok) throw new Error(salaryData.message || "Could not load salary records.");
        if (!attendanceResponse.ok) throw new Error(attendanceData.message || "Could not load attendance.");
        setEmployees(employeeData.employees ?? []);
        setSalaryRecords(salaryData.records ?? []);
        setAttendanceRecords(attendanceData.records ?? []);
        setError("");
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load staff records.");
      }
    };
    void loadOnMount();
  }, []);

  const tabs = [
    { key: "employees" as const, label: "Employees", icon: Users },
    { key: "attendance" as const, label: "Attendance", icon: CalendarCheck },
    { key: "salaries" as const, label: "Salary", icon: WalletCards },
  ];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <div>
      <div>
        <h1 className="page-title text-2xl font-bold">Staff Management</h1>
        <p className="mt-1 text-sm text-slate-500">{role === "owner" ? "Owner" : "Supervisor"} staff controls for employees, attendance and salaries.</p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold ${tab === key ? "bg-[#003b71] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}

      {tab === "employees" && (
        <div className="mt-5">
          <EmployeeManagement ownerName={name} embedded canEdit onChanged={setEmployees} />
        </div>
      )}

      {tab === "attendance" && (
        <section className="app-card mt-5 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-bold text-slate-800">Today&apos;s Attendance</h2>
            <p className="mt-1 text-xs text-slate-400">Employee status is shown from the staff directory.</p>
          </div>
          <div className="table-shell border-0 rounded-none">
            <table>
              <thead><tr><th>Employee</th><th>Role</th><th>Today</th><th>Status</th></tr></thead>
              <tbody>
                {employees.map(employee => (
                  <tr key={employee._id}>
                    <td className="font-bold">{employee.name}</td>
                    <td>{employee.role}</td>
                    <td>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date())}</td>
                    <td>
                      {attendanceRecords.some(record => record.employeeId === employee._id && record.dateKey === today && record.status === "present")
                        ? <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">Present</span>
                        : <button type="button" onClick={() => void markPresent(employee._id)} className="rounded-lg bg-[#f36f21] px-3 py-2 text-xs font-bold text-white hover:bg-[#d95d19]">Mark Present</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {employees.length === 0 && <p className="p-6 text-sm text-slate-400">No employees recorded.</p>}
        </section>
      )}

      {tab === "salaries" && (
        <div className="mt-5">
          <SalaryForm onSaved={() => void loadSalaryRecords()} />
          <section className="app-card mt-5 overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-bold text-slate-800">Salary History</h2>
              <p className="mt-1 text-xs text-slate-400">Shared salary register for all staff.</p>
            </div>
            <div className="table-shell border-0 rounded-none">
              <table>
                <thead><tr><th>Employee</th><th>Month</th><th>Salary</th><th>Paid</th><th>Pending</th><th>Method</th></tr></thead>
                <tbody>
                  {salaryRecords.map(record => (
                    <tr key={record._id}>
                      <td className="font-bold">{record.employeeName}</td>
                      <td>{record.month}</td>
                      <td>{money(record.salaryAmountPaise / 100)}</td>
                      <td>{money(record.paidAmountPaise / 100)}</td>
                      <td>{money(record.pendingAmountPaise / 100)}</td>
                      <td className="capitalize">{record.paymentMethod}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {salaryRecords.length === 0 && <p className="p-6 text-sm text-slate-400">No salary records yet.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
