"use client";

import { FormEvent, useEffect, useState } from "react";
import DashboardShell from "@/components/layout/DashboardShell";

type Employee = {
  _id: string;
  name: string;
  contactNumber: string;
  role: string;
  joiningDate: string;
  status: "active" | "inactive";
};

type EmployeeForm = {
  name: string;
  contactNumber: string;
  role: string;
  joiningDate: string;
  status: "active" | "inactive";
};

const emptyForm: EmployeeForm = {
  name: "",
  contactNumber: "",
  role: "",
  joiningDate: "",
  status: "active",
};

export default function EmployeeManagement({
  ownerName,
  embedded = false,
  canEdit = true,
  onChanged,
}: {
  ownerName: string;
  embedded?: boolean;
  canEdit?: boolean;
  onChanged?: (employees: Employee[]) => void;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [form, setForm] = useState<EmployeeForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadOnMount = async () => {
      setLoadingEmployees(true);
      try {
        const response = await fetch("/api/employees");
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load employees.");
        setEmployees(data.employees);
        onChanged?.(data.employees);
        setError("");
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load employees.");
      } finally {
        setLoadingEmployees(false);
      }
    };
    void loadOnMount();
  }, [onChanged]);

  async function loadEmployees() {
    setLoadingEmployees(true);
    try {
      const response = await fetch("/api/employees");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load employees.");
      setEmployees(data.employees);
      onChanged?.(data.employees);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load employees.");
    } finally {
      setLoadingEmployees(false);
    }
  }

  function startEdit(employee: Employee) {
    setEditingId(employee._id);
    setForm({
      name: employee.name,
      contactNumber: employee.contactNumber,
      role: employee.role,
      joiningDate: new Date(employee.joiningDate).toISOString().slice(0, 10),
      status: employee.status,
    });
    setMessage("");
    setError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(editingId ? `/api/employees/${editingId}` : "/api/employees", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save employee.");
      setMessage(editingId ? "Employee updated." : "Employee added.");
      setForm(emptyForm);
      setEditingId(null);
      await loadEmployees();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save employee.");
    } finally {
      setLoading(false);
    }
  }

  async function deleteEmployee(employee: Employee) {
    if (!window.confirm(`Delete ${employee.name}?`)) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/employees/${employee._id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete employee.");
      if (editingId === employee._id) cancelEdit();
      setMessage("Employee deleted.");
      await loadEmployees();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete employee.");
    }
  }

  const content = (
    <>
      <div>
        <h1 className="page-title text-2xl font-bold">Employee Management</h1>
        <p className="mt-1 text-sm text-slate-500">Manage pump staff, contact details, roles and status.</p>
      </div>

      {canEdit && <form onSubmit={submit} className="app-card mt-6 p-5">
        <h2 className="font-bold">{editingId ? "Edit employee" : "Add employee"}</h2>
        <div className="form-grid two mt-4 md:grid-cols-3">
          <label className="field-label">Employee name
            <input required maxLength={100} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className="field-control" />
          </label>
          <label className="field-label">Contact number
            <input required minLength={5} maxLength={20} value={form.contactNumber} onChange={event => setForm({ ...form, contactNumber: event.target.value })} className="field-control" />
          </label>
          <label className="field-label">Role
            <input required maxLength={100} value={form.role} onChange={event => setForm({ ...form, role: event.target.value })} className="field-control" />
          </label>
          <label className="field-label">Joining date
            <input required type="date" value={form.joiningDate} onChange={event => setForm({ ...form, joiningDate: event.target.value })} className="field-control" />
          </label>
          <label className="field-label">Status
            <select value={form.status} onChange={event => setForm({ ...form, status: event.target.value === "inactive" ? "inactive" : "active" })} className="field-control">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
        {message && <p role="status" className="mt-4 text-sm text-green-700">{message}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          <button disabled={loading} className="primary-button">{loading ? "Saving..." : editingId ? "Save changes" : "Add employee"}</button>
          {editingId && <button type="button" onClick={cancelEdit} className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>}
        </div>
      </form>}

      <div className="table-shell mt-5">
        <table>
          <thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>Joining date</th><th>Status</th>{canEdit && <th>Actions</th>}</tr></thead>
          <tbody>
            {employees.map(employee => (
              <tr key={employee._id}>
                <td className="font-bold">{employee.name}</td>
                <td>{employee.contactNumber}</td>
                <td>{employee.role}</td>
                <td>{new Date(employee.joiningDate).toLocaleDateString("en-IN")}</td>
                <td><span className={`rounded-full px-2 py-1 text-xs font-bold ${employee.status === "active" ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>{employee.status}</span></td>
                {canEdit && <td><div className="flex gap-3"><button type="button" onClick={() => startEdit(employee)} className="text-xs font-bold text-[#003b71] hover:text-[#f36f21]">Edit</button><button type="button" onClick={() => void deleteEmployee(employee)} className="text-xs font-bold text-red-600">Delete</button></div></td>}
              </tr>
            ))}
          </tbody>
        </table>
        {loadingEmployees && <p className="p-6 text-sm text-slate-500">Loading employees…</p>}
        {!loadingEmployees && employees.length === 0 && <p className="p-6 text-sm text-slate-400">No employees recorded yet.</p>}
      </div>
    </>
  );

  if (embedded) return content;
  return <DashboardShell role="owner" name={ownerName}>{content}</DashboardShell>;
}
