"use client";
import { FormEvent, useEffect, useState } from "react";

type Employee = {
  name: string;
  role: string;
  status: "active" | "inactive";
};

export default function SalaryForm({ onSaved }: { onSaved?: () => void }) {
  const [employeeName,setEmployeeName]=useState("");
  const [month,setMonth]=useState(new Date().toISOString().slice(0,7));
  const [salaryAmount,setSalaryAmount]=useState("");
  const [paidAmount,setPaidAmount]=useState("");
  const [paymentMethod,setPaymentMethod]=useState<"cash"|"online">("cash");
  const [paymentDate,setPaymentDate]=useState(new Date().toISOString().slice(0,10));
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [employees,setEmployees]=useState<Employee[]>([]);

  useEffect(() => {
    void fetch("/api/employees")
      .then(async response => {
        const data = await response.json();
        if (response.ok) setEmployees(data.employees ?? []);
      })
      .catch(() => {});
  }, []);
  async function submit(e:FormEvent) {
    e.preventDefault();setMessage("");setError("");
    const response=await fetch("/api/salaries",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({employeeName,month,salaryAmount:Number(salaryAmount),paidAmount:Number(paidAmount),paymentMethod,paymentDate})});
    const data=await response.json();
    if(!response.ok){setError(data.message||"Unable to save salary.");return;}
    setMessage("Salary record saved.");setEmployeeName("");setSalaryAmount("");setPaidAmount("");
    if (onSaved) onSaved();
    else window.location.reload();
  }
  return <form onSubmit={submit} className="grid max-w-4xl gap-3 rounded-xl border bg-white p-5 sm:grid-cols-2">
    <label className="text-sm">Employee / Supervisor<select required value={employeeName} onChange={e=>setEmployeeName(e.target.value)} className="mt-1 w-full rounded-lg border p-3"><option value="">Select employee or supervisor</option>{employees.filter(employee=>employee.status==="active").map(employee=><option key={employee.name} value={employee.name}>{employee.name} — {employee.role}</option>)}</select></label>
    <label className="text-sm">Salary month<input type="month" required value={month} onChange={e=>setMonth(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label>
    <label className="text-sm">Salary amount (₹)<input type="number" min="0" step="0.01" required value={salaryAmount} onChange={e=>setSalaryAmount(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label>
    <label className="text-sm">Paid amount (₹)<input type="number" min="0" step="0.01" required value={paidAmount} onChange={e=>setPaidAmount(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label>
    <label className="text-sm">Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value as "cash"|"online")} className="mt-1 w-full rounded-lg border p-3"><option value="cash">Cash</option><option value="online">Online</option></select></label>
    <label className="text-sm">Payment date<input type="date" required value={paymentDate} onChange={e=>setPaymentDate(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label>
    {message&&<p className="text-sm text-green-700">{message}</p>}{error&&<p className="text-sm text-red-700">{error}</p>}
    <div className="sm:col-span-2"><button className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white">Save salary</button></div>
  </form>;
}
