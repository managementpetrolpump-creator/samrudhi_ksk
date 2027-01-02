"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import {
  ArrowLeft, Banknote, ChevronLeft, ChevronRight, CreditCard, LayoutGrid, List, ReceiptText, Search, Users,
} from "lucide-react";

type Party = {
  _id: string;
  name: string;
  contactNumber?: string;
  openingBalancePaise: number;
  outstandingPaise: number;
  paidPaise: number;
  advancePaise: number;
  status: "open" | "closed";
};
type Expense = {
  _id: string;
  partyId?: string;
  dateKey: string;
  category: string;
  description: string;
  amountPaise: number;
  paidPaise: number;
  outstandingPaise: number;
  partyName?: string;
  paymentMethod?: "cash" | "upi" | "bank";
  employeeName?: string;
  referenceNumber?: string;
  status: "open" | "paid" | "closed";
};
type Payment = {
  _id: string;
  partyName: string;
  amountPaise: number;
  paymentDate: string;
  method: string;
  referenceNumber?: string;
  expenseId?: string;
};
type PartyTransaction = {
  _id: string;
  partyId: string;
  type: "debit" | "credit";
  amountPaise: number;
  dateKey: string;
  transactionDate: string;
  sourceType: "expense" | "opening" | "payment" | "advance" | "advance_applied" | "correction";
  sourceId?: string;
  description?: string;
  referenceNumber?: string;
};

function SummaryCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "orange" | "red" | "green" | "blue" }) {
  const styles = {
    orange: "bg-orange-50 text-orange-600",
    red: "bg-red-50 text-red-600",
    green: "bg-[#eaf2f8] text-[#003b71]",
    blue: "bg-blue-50 text-blue-600",
  };
  return (
    <section className="app-card flex items-center gap-3 px-4 py-3.5">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${styles[tone]}`}>{icon}</span>
      <div className="min-w-0"><p className="text-[11px] font-bold text-slate-400">{label}</p><p className="mt-1 truncate text-lg font-black text-slate-800">{value}</p></div>
    </section>
  );
}

const categoryLabels: Record<string, string> = {
  food_tea: "Food / Tea",
  lunch: "Lunch",
  advance: "Advance",
  staff_advance: "Staff Advance",
  transport: "Transport",
  maintenance: "Maintenance",
  electricity: "Electricity",
  miscellaneous: "Miscellaneous",
  party_outstanding: "Party Outstanding",
  party_credit_purchase: "Party Credit Purchase",
};

export default function ExpenseLedger() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [tab, setTab] = useState<"expenses" | "outstanding" | "payments">("expenses");
  const [parties, setParties] = useState<Party[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [transactions, setTransactions] = useState<PartyTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [dateKey, setDateKey] = useState(today);
  const [category, setCategory] = useState("food_tea");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyContact, setPartyContact] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [expensePaymentMethod, setExpensePaymentMethod] = useState("cash");
  const [employeeName, setEmployeeName] = useState("");
  const [expenseReference, setExpenseReference] = useState("");
  const [applyAdvance, setApplyAdvance] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterMethod, setFilterMethod] = useState("");
  const [filterParty, setFilterParty] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [partySearch, setPartySearch] = useState("");
  const [partyStatusFilter, setPartyStatusFilter] = useState<"all" | "open" | "closed">("open");
  const [partySort, setPartySort] = useState<"outstanding" | "name" | "paid">("outstanding");
  const [partyPage, setPartyPage] = useState(1);
  const [partyView, setPartyView] = useState<"table" | "cards">("table");
  const [newPartyName, setNewPartyName] = useState("");
  const [newPartyContact, setNewPartyContact] = useState("");
  const [newPartyOpening, setNewPartyOpening] = useState("");
  const [linkedPartyId, setLinkedPartyId] = useState("");

  const [partyId, setPartyId] = useState("");
  const [selectedExpenseId, setSelectedExpenseId] = useState("");
  const [detailsPartyId, setDetailsPartyId] = useState("");
  const [showAddCredit, setShowAddCredit] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/expenses");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load expense records.");
      setParties(data.parties || []);
      setExpenses(data.expenses || []);
      setPayments(data.payments || []);
      setTransactions(data.transactions || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load expense records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const loadOnMount = async () => {
      try {
        const response = await fetch("/api/expenses");
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load expense records.");
        setParties(data.parties || []);
        setExpenses(data.expenses || []);
        setPayments(data.payments || []);
        setTransactions(data.transactions || []);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load expense records.");
      } finally {
        setLoading(false);
      }
    };
    void loadOnMount();
  }, []);

  function editExpense(expense: Expense) {
    setEditingExpenseId(expense._id);
    setDateKey(expense.dateKey);
    setCategory(expense.category);
    setAmount(String(expense.amountPaise / 100));
    setDescription(expense.description || "");
    setPartyName(expense.partyName || "");
    setExpensePaymentMethod(expense.paymentMethod || "cash");
    setEmployeeName(expense.employeeName || "");
    setExpenseReference(expense.referenceNumber || "");
    setApplyAdvance(false);
  }

  async function deleteExpense(expense: Expense) {
    const reason = window.prompt("Reason for deleting this expense (required):");
    if (!reason?.trim()) return;
    try {
      const response = await fetch(`/api/expenses/${expense._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete expense.");
      setMessage("Expense deleted and reversed from party balances.");
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete expense.");
    }
  }

  async function createParty(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPartyName,
          contactNumber: newPartyContact,
          openingBalance: newPartyOpening ? Number(newPartyOpening) : 0,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save party.");
      setMessage(data.duplicate ? "Party already exists." : "Party added successfully.");
      setNewPartyName("");
      setNewPartyContact("");
      setNewPartyOpening("");
      await load();
    } catch (partyError) {
      setError(partyError instanceof Error ? partyError.message : "Could not save party.");
    }
  }

  async function reversePayment(payment: Payment) {
    const reason = window.prompt("Reason for reversing this payment (required):");
    if (!reason?.trim()) return;
    try {
      const response = await fetch(`/api/party-payments/${payment._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not reverse payment.");
      setMessage("Payment reversed and outstanding balance recalculated.");
      await load();
    } catch (reverseError) {
      setError(reverseError instanceof Error ? reverseError.message : "Could not reverse payment.");
    }
  }

  async function saveExpense(event: FormEvent) {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setMessage("");
    setError("");
    const needsParty = category === "party_outstanding" || category === "party_credit_purchase";
    const needsEmployee = category === "staff_advance";
    if (needsParty && !partyName.trim()) {
      setError("Party name is required.");
      submitLock.current = false;
      setSubmitting(false);
      return;
    }
    if (needsEmployee && !employeeName.trim()) {
      setError("Employee / person name is required for a staff advance.");
      submitLock.current = false;
      setSubmitting(false);
      return;
    }
    if (!window.confirm(`Save this ${categoryLabels[category] || "expense"} for ${money(Number(amount))}?`)) {
      submitLock.current = false;
      setSubmitting(false);
      return;
    }
    try {
      const idempotencyKey = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${dateKey}-${category}-${amount}-${Date.now()}`;
      const response = await fetch(editingExpenseId ? `/api/expenses/${editingExpenseId}` : "/api/expenses", {
        method: editingExpenseId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...(editingExpenseId ? {} : { "Idempotency-Key": idempotencyKey }) },
        body: JSON.stringify({
          dateKey,
          category,
          amount: Number(amount),
          description,
          partyName: needsParty ? partyName : undefined,
          partyContact: needsParty ? partyContact : undefined,
          openingBalance: needsParty && openingBalance ? Number(openingBalance) : undefined,
          paymentMethod: expensePaymentMethod,
          employeeName,
          referenceNumber: expenseReference,
          applyAdvance,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save expense.");
      setMessage(editingExpenseId ? "Expense updated successfully." : "Expense saved successfully.");
      setEditingExpenseId("");
      setAmount("");
      setDescription("");
      setPartyName("");
      setPartyContact("");
      setOpeningBalance("");
      setExpenseReference("");
      setApplyAdvance(false);
      setShowAddCredit(false);
      setCategory("food_tea");
      await load();
      if (needsParty && data.party?._id) {
        setLinkedPartyId(data.party._id);
        setPartyId(data.party._id);
        setMessage(`Expense saved. ${data.party.name} now has an outstanding balance of ${money(data.party.outstandingPaise / 100)}.`);
        setTab("outstanding");
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save expense.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  async function savePayment(event: FormEvent) {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setMessage("");
    setError("");
    if (!partyId) {
      setError("Select a party.");
      submitLock.current = false;
      setSubmitting(false);
      return;
    }
    if (!window.confirm(`Record ${money(Number(paymentAmount))} as payment for ${selectedParty?.name || "the selected party"}?`)) {
      submitLock.current = false;
      setSubmitting(false);
      return;
    }
    try {
      const idempotencyKey = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${partyId}-${Date.now()}-${paymentAmount}`;
      const response = await fetch("/api/party-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({
          partyId,
          expenseId: selectedExpenseId || undefined,
          amount: Number(paymentAmount),
          paymentDate,
          method: paymentMethod,
          referenceNumber,
          remarks: paymentRemarks,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not record payment.");
      setMessage(data.remaining === 0 ? "Payment recorded. Party balance is now cleared and closed." : "Payment recorded. Outstanding balance updated.");
      setPaymentAmount("");
      setReferenceNumber("");
      setPaymentRemarks("");
      setSelectedExpenseId("");
      await load();
      setPartyId("");
      setTab(data.remaining === 0 ? "outstanding" : "payments");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not record payment.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const openParties = parties.filter(party => party.status === "open" && party.outstandingPaise > 0);
  const searchedParties = parties.filter(party => {
    if (partyStatusFilter === "open" && party.status !== "open") return false;
    if (partyStatusFilter === "closed" && party.status !== "closed") return false;
    if (!partySearch.trim()) return true;
    const needle = partySearch.trim().toLowerCase();
    return party.name.toLowerCase().includes(needle) || (party.contactNumber || "").includes(needle);
  });
  const visibleParties = [...searchedParties].sort((a, b) => {
    if (partySort === "name") return a.name.localeCompare(b.name);
    if (partySort === "paid") return b.paidPaise - a.paidPaise;
    return b.outstandingPaise - a.outstandingPaise;
  });
  const partyPageSize = partyView === "table" ? 15 : 9;
  const partyPageCount = Math.max(1, Math.ceil(visibleParties.length / partyPageSize));
  const paginatedParties = visibleParties.slice((partyPage - 1) * partyPageSize, partyPage * partyPageSize);
  const totalOutstanding = openParties.reduce((sum, party) => sum + party.outstandingPaise, 0);
  const selectedParty = parties.find(party => party._id === partyId);
  const selectedCreditParty = parties.find(party => party.name === partyName);
  const outstandingBills = expenses.filter(expense =>
    expense.partyId === partyId && expense.outstandingPaise > 0 && expense.status !== "paid",
  );
  const selectedBill = outstandingBills.find(expense => expense._id === selectedExpenseId);
  const detailsParty = parties.find(party => party._id === detailsPartyId);
  const detailsTransactions = transactions
    .filter(transaction => transaction.partyId === detailsPartyId)
    .sort((a, b) => a.transactionDate.localeCompare(b.transactionDate));
  const filteredExpenses = expenses.filter(expense => {
    if (filterFrom && expense.dateKey < filterFrom) return false;
    if (filterTo && expense.dateKey > filterTo) return false;
    if (filterCategory && expense.category !== filterCategory) return false;
    if (filterMethod && expense.paymentMethod !== filterMethod) return false;
    if (filterParty && expense.partyName !== filterParty) return false;
    if (filterStatus === "open" && expense.status !== "open") return false;
    if (filterStatus === "paid" && expense.status !== "paid" && expense.status !== "closed") return false;
    return true;
  });
  const periodExpenseTotal = filteredExpenses.reduce((sum, expense) => sum + expense.amountPaise, 0);
  const todayExpenseTotal = expenses
    .filter(expense => expense.dateKey === today)
    .reduce((sum, expense) => sum + expense.amountPaise, 0);
  const monthPrefix = today.slice(0, 7);
  const monthlyExpenseTotal = expenses
    .filter(expense => expense.dateKey.startsWith(monthPrefix))
    .reduce((sum, expense) => sum + expense.amountPaise, 0);
  const totalPayments = payments.reduce((sum, payment) => sum + payment.amountPaise, 0);

  function totalCreditPaise(party: Party) {
    return party.paidPaise + party.outstandingPaise;
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Expense summary">
        <SummaryCard icon={<ReceiptText />} label="Today" value={money(todayExpenseTotal / 100)} tone="orange" />
        <SummaryCard icon={<ReceiptText />} label="This Month" value={money(monthlyExpenseTotal / 100)} tone="orange" />
        <SummaryCard icon={<Users />} label="Party Outstanding" value={money(totalOutstanding / 100)} tone="red" />
        <SummaryCard icon={<Banknote />} label="Payments Recorded" value={money(totalPayments / 100)} tone="green" />
      </div>

      <div className="mt-5 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5">
        {([
          ["expenses", "Daily Expenses"],
          ["outstanding", "Party Outstanding"],
          ["payments", "Party Payments"],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" onClick={() => { setTab(key); setMessage(""); setError(""); }} className={`rounded-lg px-4 py-2 text-sm font-bold ${tab === key ? "bg-[#003b71] text-white ring-1 ring-[#f36f21]/50" : "text-slate-600 hover:bg-slate-100"}`}>
            {label}
            {key === "outstanding" && openParties.length > 0 && <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white">{openParties.length}</span>}
          </button>
        ))}
      </div>

      {message && <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{message}</p>}
      {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}

      {tab === "expenses" && (
        <div className="mt-5 grid gap-5 xl:grid-cols-[380px_1fr]">
          <form onSubmit={saveExpense} className="app-card h-fit p-5">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-50 text-orange-600"><ReceiptText className="h-5 w-5" /></span>
              <div><h2 className="font-bold text-slate-800">{editingExpenseId ? "Edit Expense" : "Log Daily Expense"}</h2><p className="mt-0.5 text-xs text-slate-400">Add and categorize a real expense</p></div>
            </div>
            <div className="mt-5 form-grid">
              <label className="field-label">Date
                <input type="date" required value={dateKey} onChange={event => setDateKey(event.target.value)} className="field-control" />
              </label>
              <label className="field-label">Expense type
                <select value={category} onChange={event => setCategory(event.target.value)} className="field-control">
                  <option value="food_tea">Food / Tea</option>
                  <option value="lunch">Lunch</option>
                  <option value="staff_advance">Staff Advances</option>
                  <option value="transport">Transport</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="electricity">Electricity</option>
                  <option value="miscellaneous">Miscellaneous</option>
                </select>
              </label>
              <label className="field-label">Amount (₹)
                <input type="number" min="0.01" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} className="field-control" placeholder="0.00" />
              </label>
              <label className="field-label">Payment method
                <select value={expensePaymentMethod} onChange={event => setExpensePaymentMethod(event.target.value)} className="field-control">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank</option>
                </select>
              </label>
              <label className="field-label">Employee / Person {category === "staff_advance" ? "(required)" : "(optional)"}
                <input value={employeeName} onChange={event => setEmployeeName(event.target.value)} className="field-control" placeholder="Employee or person name" />
              </label>
              <label className="field-label">Reference number (optional)
                <input value={expenseReference} onChange={event => setExpenseReference(event.target.value)} maxLength={100} className="field-control" placeholder="Bill, invoice, or receipt number" />
              </label>
              <label className="field-label">Description
                <textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={500} rows={3} className="field-control" placeholder="Optional details" />
              </label>
              <button type="submit" disabled={submitting} className="primary-button">{submitting ? "Saving..." : editingExpenseId ? "Update Expense" : "Save Expense"}</button>
            </div>
          </form>

          <section className="app-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div><h2 className="font-bold text-slate-800">Expense Records</h2><p className="mt-0.5 text-xs text-slate-400">{filteredExpenses.length} records in this view</p></div>
              <span className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-black text-slate-800">{money(periodExpenseTotal / 100)}</span>
            </div>
            <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-6">
              <label className="field-label">From date<input type="date" value={filterFrom} onChange={event => setFilterFrom(event.target.value)} className="field-control" /></label>
              <label className="field-label">To date<input type="date" value={filterTo} onChange={event => setFilterTo(event.target.value)} className="field-control" /></label>
              <label className="field-label">Category
                <select value={filterCategory} onChange={event => setFilterCategory(event.target.value)} className="field-control">
                  <option value="">All categories</option>
                  {Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <label className="field-label">Payment method
                <select value={filterMethod} onChange={event => setFilterMethod(event.target.value)} className="field-control">
                  <option value="">All methods</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank</option>
                </select>
              </label>
              <label className="field-label">Party
                <select value={filterParty} onChange={event => setFilterParty(event.target.value)} className="field-control">
                  <option value="">All parties</option>
                  {parties.map(party => <option key={party._id} value={party.name}>{party.name}</option>)}
                </select>
              </label>
              <label className="field-label">Status
                <select value={filterStatus} onChange={event => setFilterStatus(event.target.value)} className="field-control">
                  <option value="">All statuses</option>
                  <option value="open">Unpaid / Partially paid</option>
                  <option value="paid">Paid / Closed</option>
                </select>
              </label>
            </div>
            <div className="table-shell border-0 rounded-none">
            <table>
              <thead><tr><th>Date</th><th>Expense</th><th>Party / Employee</th><th>Amount</th><th>Method</th><th>Reference</th><th>Balance due</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredExpenses.map(expense => (
                  <tr key={expense._id}>
                    <td>{expense.dateKey}</td>
                    <td><b>{categoryLabels[expense.category] || expense.category}</b>{expense.description && <p className="mt-1 text-xs text-slate-400">{expense.description}</p>}</td>
                    <td>{expense.partyName || expense.employeeName || "-"}</td>
                    <td className="font-bold">{money(expense.amountPaise / 100)}</td>
                    <td className="capitalize">{expense.paymentMethod || "cash"}</td>
                    <td>{expense.referenceNumber || "-"}</td>
                    <td>{expense.partyName ? money(expense.outstandingPaise / 100) : "-"}</td>
                    <td><StatusBadge status={expense.partyName ? (expense.outstandingPaise > 0 ? "open" : "paid") : "closed"} /></td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {expense.partyName && <button type="button" onClick={() => {
                          const party = parties.find(item => item.name === expense.partyName);
                          if (party) setLinkedPartyId(party._id);
                          setTab("outstanding");
                        }} className="text-xs font-bold text-[#003b71] hover:text-[#f36f21]">View balance</button>}
                        {expense.partyName && expense.outstandingPaise > 0 && <button type="button" onClick={() => {
                          const party = parties.find(item => item.name === expense.partyName);
                          if (party) setPartyId(party._id);
                          setTab("payments");
                        }} className="text-xs font-bold text-green-700">Pay</button>}
                        <button type="button" onClick={() => editExpense(expense)} className="text-xs font-bold text-blue-700">Edit</button>
                        <button type="button" onClick={() => void deleteExpense(expense)} className="text-xs font-bold text-red-700">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && expenses.length === 0 && <p className="p-6 text-center text-sm text-slate-400">No expenses recorded yet.</p>}
            </div>
          </section>
        </div>
      )}

      {tab === "outstanding" && (
        <div className="mt-5">
          <div className="mb-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
            <section className="app-card h-fit self-start p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div><h2 className="font-bold text-slate-800">Party balances</h2><p className="mt-1 text-xs text-slate-400">Search and review all parties</p></div>
                <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
                  <button type="button" onClick={() => { setCategory("party_credit_purchase"); setShowAddCredit(value => !value); setPartyName(""); setAmount(""); setDescription(""); }} className="primary-button whitespace-nowrap">Add Credit</button>
                  <div className="flex rounded-lg border border-slate-200 p-1">
                    <button type="button" aria-label="Table view" onClick={() => { setPartyView("table"); setPartyPage(1); }} className={`rounded-md p-2 ${partyView === "table" ? "bg-[#003b71] text-white" : "text-slate-500"}`}><List className="h-4 w-4" /></button>
                    <button type="button" aria-label="Card view" onClick={() => { setPartyView("cards"); setPartyPage(1); }} className={`rounded-md p-2 ${partyView === "cards" ? "bg-[#003b71] text-white" : "text-slate-500"}`}><LayoutGrid className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
              {showAddCredit && (
                <form onSubmit={saveExpense} className="app-card mb-5 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div><h2 className="font-bold text-slate-800">Add Party Credit</h2><p className="mt-1 text-xs text-slate-400">Record a new credit purchase or service.</p></div>
                    <button type="button" onClick={() => setShowAddCredit(false)} className="text-xs font-bold text-slate-500">Cancel</button>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="field-label">Party
                      <select required value={partyName} onChange={event => setPartyName(event.target.value)} className="field-control">
                        <option value="">Select party</option>
                        {parties.map(party => <option key={party._id} value={party.name}>{party.name}</option>)}
                      </select>
                    </label>
                    <label className="field-label">Date<input type="date" required value={dateKey} onChange={event => setDateKey(event.target.value)} className="field-control" /></label>
                    <label className="field-label">Amount (₹)<input type="number" min="0.01" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} className="field-control" /></label>
                    <label className="field-label">Description<input value={description} onChange={event => setDescription(event.target.value)} maxLength={500} className="field-control" placeholder="Purchase or service details" /></label>
                  </div>
                  {selectedCreditParty && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50 p-3">
                      <p className="text-sm text-blue-800"><b>Available advance:</b> {money(selectedCreditParty.advancePaise / 100)}</p>
                      <label className="flex items-center gap-2 text-sm font-bold text-blue-800">
                        <input type="checkbox" checked={applyAdvance} onChange={event => setApplyAdvance(event.target.checked)} />
                        Apply advance to this credit
                      </label>
                    </div>
                  )}
                  <button type="submit" disabled={submitting} className="primary-button mt-4">{submitting ? "Saving..." : "Save Credit"}</button>
                </form>
              )}
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_170px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input value={partySearch} onChange={event => { setPartySearch(event.target.value); setPartyPage(1); }} className="field-control mt-0 pl-9" placeholder="Party name or contact number" />
                </div>
                <select aria-label="Party status" value={partyStatusFilter} onChange={event => { setPartyStatusFilter(event.target.value as "all" | "open" | "closed"); setPartyPage(1); }} className="field-control mt-0">
                  <option value="open">Balance due only</option>
                  <option value="all">All parties</option>
                  <option value="closed">Closed only</option>
                </select>
                <select aria-label="Sort parties" value={partySort} onChange={event => { setPartySort(event.target.value as "outstanding" | "name" | "paid"); setPartyPage(1); }} className="field-control mt-0">
                  <option value="outstanding">Highest outstanding</option>
                  <option value="name">Party name A–Z</option>
                  <option value="paid">Highest paid</option>
                </select>
              </div>
            </section>
            <form onSubmit={createParty} className="app-card h-fit self-start p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-slate-800"><Users className="h-4 w-4 text-[#003b71]" />Add a party</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <input required value={newPartyName} onChange={event => setNewPartyName(event.target.value)} className="field-control mt-0" placeholder="Party name" />
                <input value={newPartyContact} onChange={event => setNewPartyContact(event.target.value)} className="field-control mt-0" placeholder="Contact number" />
                <input type="number" min="0" step="0.01" value={newPartyOpening} onChange={event => setNewPartyOpening(event.target.value)} className="field-control mt-0 sm:col-span-2" placeholder="Opening balance (optional)" />
                <button type="submit" className="primary-button sm:col-span-2">Save Party</button>
              </div>
            </form>
          </div>
          <section className="app-card mb-5 flex flex-col items-start gap-4 overflow-hidden border-b-4 border-b-[#f36f21] bg-[linear-gradient(135deg,#003b71,#175e9a)] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10"><CreditCard className="h-6 w-6" /></span><div><p className="text-sm text-white/75">Total Outstanding</p><p className="mt-1 text-3xl font-black">{money(totalOutstanding / 100)}</p></div></div>
            <div className="rounded-lg bg-white/10 px-4 py-2 text-right"><p className="text-[10px] uppercase tracking-wide text-white/60">Active Parties</p><p className="mt-1 text-lg font-black">{openParties.length}</p></div>
          </section>
          {partyView === "table" ? (
            <section className="app-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div><h2 className="font-bold text-slate-800">Party balances</h2><p className="mt-1 text-xs text-slate-400">{visibleParties.length} parties found</p></div>
                <span className="text-xs font-bold text-slate-500">Page {partyPage} of {partyPageCount}</span>
              </div>
              <div className="table-shell border-0 rounded-none">
                <table>
                  <thead><tr><th>Party name</th><th>Total credit</th><th>Paid</th><th>Balance due</th><th>Status</th></tr></thead>
                  <tbody>
                    {paginatedParties.map(party => (
                      <tr key={party._id} className={linkedPartyId === party._id ? "bg-blue-50/60" : ""}>
                        <td><button type="button" onClick={() => setDetailsPartyId(party._id)} className="font-bold text-[#003b71] hover:text-[#f36f21] hover:underline">{party.name}</button></td>
                        <td className="font-bold">{money(totalCreditPaise(party) / 100)}</td>
                        <td className="font-bold text-green-700">{money(party.paidPaise / 100)}</td>
                        <td className={party.outstandingPaise > 0 ? "font-black text-red-600" : "text-slate-500"} title="Amount still payable">{money(party.outstandingPaise / 100)}</td>
                        <td><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${party.status === "open" ? party.paidPaise > 0 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>{party.status === "open" ? party.paidPaise > 0 ? "Partially paid" : "Payment due" : "Paid / Closed"}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
                <b>Balance due</b> is the amount still payable. <b>Paid so far</b> is already received. <b>Available advance</b> is separate and is used for future credit purchases.
              </p>
              {visibleParties.length === 0 && <p className="p-8 text-center text-sm text-slate-400">No parties match the current filters.</p>}
            </section>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {paginatedParties.map(party => (
                <section key={party._id} className={`app-card p-5 ${linkedPartyId === party._id ? "ring-2 ring-[#f36f21]/25" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div><button type="button" onClick={() => setDetailsPartyId(party._id)} className="text-left text-lg font-black text-[#003b71] hover:text-[#f36f21] hover:underline">{party.name}</button><p className="mt-1 text-xs text-slate-400">{party.contactNumber || "No contact"}</p></div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${party.status === "open" ? party.paidPaise > 0 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>{party.status === "open" ? party.paidPaise > 0 ? "Partially paid" : "Payment due" : "Closed"}</span>
                  </div>
                  <p className="mt-5 text-xs font-bold text-slate-400">Balance due</p>
                  <p className="mt-1 text-3xl font-black text-red-600">{money(party.outstandingPaise / 100)}</p>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-green-50 px-3 py-2"><p className="text-slate-400">Paid so far</p><b className="text-green-700">{money(party.paidPaise / 100)}</b></div>
                    <div className="rounded-lg bg-blue-50 px-3 py-2"><p className="text-slate-400">Available advance</p><b className="text-blue-700">{money(party.advancePaise / 100)}</b></div>
                  </div>
                  {party.status === "open" && <button type="button" onClick={() => { setPartyId(party._id); setTab("payments"); }} className="primary-button mt-4 w-full">Record Payment</button>}
                </section>
              ))}
              {visibleParties.length === 0 && <p className="app-card col-span-full p-10 text-center text-sm text-slate-400">No parties match the current filters.</p>}
            </div>
          )}
          {visibleParties.length > partyPageSize && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-xs text-slate-500">Showing {(partyPage - 1) * partyPageSize + 1}–{Math.min(partyPage * partyPageSize, visibleParties.length)} of {visibleParties.length}</p>
              <div className="flex gap-2">
                <button type="button" disabled={partyPage === 1} onClick={() => setPartyPage(page => Math.max(1, page - 1))} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                <button type="button" disabled={partyPage >= partyPageCount} onClick={() => setPartyPage(page => Math.min(partyPageCount, page + 1))} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          )}

          {detailsParty && (
            <section className="mt-5 space-y-4">
              <div className="app-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><h2 className="text-xl font-black text-slate-800">{detailsParty.name}</h2><p className="mt-1 text-xs text-slate-400">{detailsParty.contactNumber || "No contact number"}</p></div>
                  <button type="button" onClick={() => setDetailsPartyId("")} className="text-xs font-bold text-slate-500">Close details</button>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-green-50 p-3"><p className="text-xs text-slate-500">Paid</p><b className="mt-1 block text-green-700">{money(detailsParty.paidPaise / 100)}</b></div>
                  <div className="rounded-lg bg-red-50 p-3"><p className="text-xs text-slate-500">Balance due</p><b className="mt-1 block text-red-700">{money(detailsParty.outstandingPaise / 100)}</b></div>
                  <div className="rounded-lg bg-blue-50 p-3"><p className="text-xs text-slate-500">Available advance</p><b className="mt-1 block text-blue-700">{money(detailsParty.advancePaise / 100)}</b></div>
                </div>
              </div>
              <PartyLedgerTable transactions={detailsTransactions} />
            </section>
          )}

        </div>
      )}

      {tab === "payments" && (
        <div className="mt-5 grid gap-5 xl:grid-cols-[380px_1fr]">
          <div className="min-w-0 space-y-5">
            {selectedParty && (
              <section className="app-card overflow-hidden">
                <div className="border-b-4 border-b-[#f36f21] bg-[linear-gradient(135deg,#003b71,#175e9a)] px-5 py-4 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Selected Party</p>
                  <p className="mt-1 text-lg font-black">{selectedParty.name}</p>
                </div>
                <div className="grid gap-2 p-4 text-xs sm:grid-cols-3">
                  <div className="rounded-lg bg-red-50 px-3 py-2"><p className="text-slate-400">Balance due</p><b className="mt-1 block text-red-700">{money(selectedParty.outstandingPaise / 100)}</b></div>
                  <div className="rounded-lg bg-green-50 px-3 py-2"><p className="text-slate-400">Paid so far</p><b className="mt-1 block text-green-700">{money(selectedParty.paidPaise / 100)}</b></div>
                  <div className="rounded-lg bg-blue-50 px-3 py-2"><p className="text-slate-400">Available advance</p><b className="mt-1 block text-blue-700">{money(selectedParty.advancePaise / 100)}</b></div>
                </div>
              </section>
            )}

            <form onSubmit={savePayment} className="app-card p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-green-50 text-green-700"><Banknote className="h-5 w-5" /></span><h2 className="font-bold text-slate-800">Update Payment</h2></div>
                <button type="button" onClick={() => setTab("outstanding")} className="flex items-center gap-1 text-xs font-bold text-[#003b71] hover:text-[#f36f21]"><ArrowLeft className="h-3 w-3" />Back</button>
              </div>
              <div className="mt-4 form-grid">
                <label className="field-label">Party
                  <select required value={partyId} onChange={event => { setPartyId(event.target.value); setSelectedExpenseId(""); }} className="field-control">
                    <option value="">Select party</option>
                    {openParties.map(party => <option key={party._id} value={party._id}>{party.name} - {money(party.outstandingPaise / 100)}</option>)}
                  </select>
                </label>
                {selectedParty && (
                  <label className="field-label">Original bill / transaction
                    <select value={selectedExpenseId} onChange={event => setSelectedExpenseId(event.target.value)} className="field-control">
                      <option value="">Apply across all outstanding bills</option>
                      {outstandingBills.map(expense => <option key={expense._id} value={expense._id}>{expense.dateKey} — {categoryLabels[expense.category] || expense.category} — {money(expense.outstandingPaise / 100)} due</option>)}
                    </select>
                  </label>
                )}
                {selectedBill && <div className="rounded-lg bg-amber-50 px-3 py-3 text-sm"><span className="text-slate-500">Selected bill balance:</span><b className="ml-2 text-amber-800">{money(selectedBill.outstandingPaise / 100)}</b></div>}
                {selectedParty && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-red-50 px-3 py-3 text-sm"><span className="text-slate-500">Balance due</span><b className="mt-1 block text-red-700">{money(selectedParty.outstandingPaise / 100)}</b></div>
                    <div className="rounded-lg bg-blue-50 px-3 py-3 text-sm"><span className="text-slate-500">Available advance</span><b className="mt-1 block text-blue-700">{money(selectedParty.advancePaise / 100)}</b></div>
                  </div>
                )}

              <label className="field-label">Payment amount (₹)
                <input type="number" min="0.01" step="0.01" max={(selectedBill?.outstandingPaise ?? selectedParty?.outstandingPaise ?? 0) / 100} required value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} className="field-control" />
              </label>
              <label className="field-label">Payment date
                <input type="date" required value={paymentDate} onChange={event => setPaymentDate(event.target.value)} className="field-control" />
              </label>
              <label className="field-label">Payment method
                <select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)} className="field-control">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank transfer</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="field-label">Reference number
                <input value={referenceNumber} onChange={event => setReferenceNumber(event.target.value)} className="field-control" placeholder="Optional" />
              </label>
              <label className="field-label">Remarks
                <textarea value={paymentRemarks} onChange={event => setPaymentRemarks(event.target.value)} maxLength={500} rows={2} className="field-control" />
              </label>
              <button type="submit" disabled={submitting} className="primary-button">{submitting ? "Saving..." : "Record Payment"}</button>
            </div>
            </form>
          </div>

          <div className="min-w-0 space-y-5">
          <section className="app-card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-bold text-slate-700"><Banknote className="h-4 w-4 text-green-600" />Payment History</div>
            <div className="table-shell border-0 rounded-none"><table>
              <thead><tr><th>Date</th><th>Party</th><th>Amount paid</th><th>Method</th><th>Reference</th><th>Actions</th></tr></thead>
              <tbody>{payments.map(payment => (
                <tr key={payment._id}>
                  <td>{new Date(payment.paymentDate).toLocaleDateString("en-IN")}</td>
                  <td className="font-bold">{payment.partyName}</td>
                  <td className="font-bold text-green-700">{money(payment.amountPaise / 100)}</td>
                  <td className="capitalize">{payment.method}</td>
                  <td>{payment.referenceNumber || "-"}</td>
                  <td><button type="button" onClick={() => void reversePayment(payment)} className="text-xs font-bold text-red-700">Reverse</button></td>
                </tr>
              ))}</tbody>
            </table></div>
            {!loading && payments.length === 0 && <p className="p-6 text-center text-sm text-slate-400">No party payments recorded yet.</p>}
          </section>
          </div>
        </div>
      )}

    </div>
  );
}

function PartyLedgerTable({ transactions }: { transactions: PartyTransaction[] }) {
  const labels: Record<PartyTransaction["sourceType"], string> = {
    expense: "Credit purchase",
    opening: "Opening balance",
    payment: "Payment received",
    advance: "Advance received",
    advance_applied: "Advance applied",
    correction: "Correction",
  };
  const rows = calculateLedgerRows(transactions);

  return (
    <section className="app-card overflow-hidden">
      <div className="border-b border-slate-100 px-4 py-3"><h2 className="font-bold text-slate-800">Transaction Ledger</h2><p className="mt-1 text-xs text-slate-400">Balance due and available advance are shown separately.</p></div>
      <div className="table-shell border-0 rounded-none">
        <table>
          <thead><tr><th>Date</th><th>Transaction</th><th>Reference</th><th>Description</th><th>Debit</th><th>Credit</th><th>Balance due</th><th>Available advance</th></tr></thead>
          <tbody>{rows.map(({ transaction, balanceDue: due, availableAdvance: advance }) => (
            <tr key={transaction._id}>
              <td>{transaction.dateKey}</td>
              <td className="font-bold">{labels[transaction.sourceType]}</td>
              <td>{transaction.referenceNumber || "-"}</td>
              <td>{transaction.description || "-"}</td>
              <td>{transaction.type === "debit" ? money(transaction.amountPaise / 100) : "-"}</td>
              <td>{transaction.type === "credit" ? money(transaction.amountPaise / 100) : "-"}</td>
              <td className="font-black text-red-700">{money(due / 100)}</td>
              <td className="font-black text-blue-700">{money(advance / 100)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {transactions.length === 0 && <p className="p-8 text-center text-sm text-slate-400">No transactions recorded for this party.</p>}
    </section>
  );
}

function calculateLedgerRows(transactions: PartyTransaction[]) {
  let balanceDue = 0;
  let availableAdvance = 0;
  return transactions.map(transaction => {
    if (transaction.sourceType === "advance") {
      availableAdvance += transaction.amountPaise;
    } else if (transaction.sourceType === "advance_applied") {
      availableAdvance -= transaction.amountPaise;
      balanceDue -= transaction.amountPaise;
    } else if (transaction.sourceType === "payment") {
      balanceDue -= transaction.amountPaise;
    } else if (transaction.sourceType === "expense" || transaction.sourceType === "opening") {
      balanceDue += transaction.amountPaise;
    } else if (transaction.type === "credit") {
      balanceDue -= transaction.amountPaise;
    } else {
      balanceDue += transaction.amountPaise;
    }
    return { transaction, balanceDue, availableAdvance };
  });
}

function StatusBadge({ status }: { status: "open" | "paid" | "closed" }) {
  const styles = status === "open"
    ? "bg-red-100 text-red-700"
    : status === "paid"
      ? "bg-green-100 text-green-700"
      : "bg-slate-100 text-slate-600";
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${styles}`}>{status === "paid" ? "Paid" : status === "open" ? "Outstanding" : "No Balance"}</span>;
}
