"use client";

import { FormEvent, useEffect, useState } from "react";

type Supervisor = {
  id: string;
  name: string;
  username: string;
  role: "supervisor";
  isActive: boolean;
  createdAt?: string;
};

export default function UserManagement() {
  const [users, setUsers] = useState<Supervisor[]>([]);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadUsers() {
    setLoading(true);
    try {
      const response = await fetch("/api/users");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load supervisor accounts.");
      setUsers(data.users ?? []);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load supervisor accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const loadOnMount = async () => {
      try {
        const response = await fetch("/api/users");
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load supervisor accounts.");
        setUsers(data.users ?? []);
        setError("");
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load supervisor accounts.");
      } finally {
        setLoading(false);
      }
    };
    void loadOnMount();
  }, []);

  async function createSupervisor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not create supervisor account.");
      setMessage("Supervisor account created.");
      setName("");
      setUsername("");
      setPassword("");
      await loadUsers();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not create supervisor account.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(user: Supervisor) {
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not update supervisor account.");
      setMessage(`${user.name} is now ${user.isActive ? "inactive" : "active"}.`);
      await loadUsers();
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Could not update supervisor account.");
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
      <form onSubmit={createSupervisor} className="app-card h-fit p-5">
        <h2 className="font-bold text-slate-800">Create Supervisor Account</h2>
        <p className="mt-1 text-xs text-slate-400">Use a unique username and a strong temporary password.</p>
        <div className="mt-5 form-grid">
          <label className="field-label">Full name
            <input required maxLength={100} value={name} onChange={event => setName(event.target.value)} className="field-control" />
          </label>
          <label className="field-label">Username
            <input required minLength={3} maxLength={50} value={username} onChange={event => setUsername(event.target.value)} className="field-control" placeholder="Supervisor login username" />
          </label>
          <label className="field-label">Temporary password
            <input required minLength={12} maxLength={128} type="password" value={password} onChange={event => setPassword(event.target.value)} className="field-control" />
          </label>
          <button disabled={saving} className="primary-button">{saving ? "Creating..." : "Create supervisor"}</button>
        </div>
      </form>

      <section className="app-card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-slate-800">Supervisor Accounts</h2>
          <p className="mt-1 text-xs text-slate-400">{users.length} accounts</p>
        </div>
        {message && <p role="status" className="mx-5 mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}
        {error && <p role="alert" className="mx-5 mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="table-shell border-0 rounded-none">
          <table>
            <thead><tr><th>Name</th><th>Username</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td className="font-bold">{user.name}</td>
                  <td>{user.username}</td>
                  <td><span className={`rounded-full px-3 py-1 text-xs font-bold ${user.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>{user.isActive ? "Active" : "Inactive"}</span></td>
                  <td><button type="button" onClick={() => void changeStatus(user)} className={`text-xs font-bold ${user.isActive ? "text-red-700" : "text-green-700"}`}>{user.isActive ? "Deactivate" : "Activate"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && <p className="p-6 text-sm text-slate-400">Loading supervisor accounts...</p>}
        {!loading && users.length === 0 && <p className="p-6 text-sm text-slate-400">No supervisor accounts yet.</p>}
      </section>
    </div>
  );
}
