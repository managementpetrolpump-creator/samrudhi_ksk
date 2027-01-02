"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Banknote, BarChart3, ChevronLeft,
  ClipboardList, Droplets, Fuel, Gauge, History, LayoutDashboard, Landmark,
  Menu, PackageSearch, ReceiptText, Settings, UserCircle, Users, X,
} from "lucide-react";
import LogoutButton from "@/components/layout/LogoutButton";

const ownerLinks = [
  ["Dashboard", "/owner/dashboard", LayoutDashboard],
  ["Fuel Management", "/owner/fuel-management", Fuel],
  ["Meter Readings", "/owner/meter-readings", Gauge],
  ["Daily Records", "/owner/daily-records", ClipboardList],
  ["Fuel Sales & Indian Oil", "/owner/cashbook", Banknote],
  ["Expenses & Parties", "/owner/expenses", ReceiptText],
  ["Bank Deposits", "/owner/deposits", Landmark],
  ["Stock & Price", "/owner/stock", PackageSearch],
  ["Staff Management", "/owner/staff", Users],
  ["Reports", "/owner/reports", BarChart3],
  ["User Management", "/owner/users", Users],
  ["Settings", "/owner/settings", Settings],
  ["Audit History", "/owner/audit", History],
] as const;

const supervisorLinks = [
  ["Dashboard", "/supervisor/dashboard", LayoutDashboard],
  ["Daily Entry", "/supervisor/daily-entry", ClipboardList],
  ["Fuel Sales & Indian Oil", "/supervisor/cashbook", Droplets],
  ["Fuel Price", "/supervisor/fuel-management", Fuel],
  ["Bank Deposits", "/supervisor/deposits", Landmark],
  ["Expenses", "/supervisor/expenses", ReceiptText],
  ["Staff Management", "/supervisor/staff", Users],
  ["Reports", "/supervisor/reports", BarChart3],
  ["My Profile", "/supervisor/profile", UserCircle],
  ["Settings", "/supervisor/settings", Settings],
] as const;

export default function DashboardShell({ role, name, children }: { role: "owner" | "supervisor"; name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const links = role === "owner" ? ownerLinks : supervisorLinks;
  const today = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <div className="min-h-screen bg-[var(--page)]">
      {mobileOpen && <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/30 md:hidden" />}
      <aside id="dashboard-sidebar" className={`fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden bg-[linear-gradient(180deg,#003b71_0%,#002d55_52%,#001a33_100%)] text-white shadow-[8px_0_24px_rgba(3,29,71,.14)] transition-all duration-200 ${collapsed ? "md:w-[78px]" : role === "supervisor" ? "md:w-[180px]" : "md:w-[238px]"} ${mobileOpen ? "w-[238px]" : "w-[238px] max-md:-translate-x-full"}`}>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[linear-gradient(115deg,rgba(255,255,255,.09),transparent_38%,rgba(255,255,255,.025)_58%,transparent)]" />
        <div className={`flex h-[76px] items-center border-b border-white/10 ${collapsed ? "justify-center px-3" : "px-5"}`}>
          <Link href={`/${role}/dashboard`} className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f36f21] text-white"><Fuel className="h-7 w-7" /></span>
            {!collapsed && <span><strong className={`block leading-tight ${role === "supervisor" ? "text-[14px]" : "text-[17px]"}`}>Samrudhi KSK</strong><small className="block text-[10px] font-semibold text-white/75">Petrol Pump</small></span>}
          </Link>
          <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="ml-auto md:hidden"><X className="h-5 w-5" /></button>
        </div>
        <nav className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {links.map(([label, href, Icon]) => {
            const active = pathname === href || (href === "/supervisor/cashbook" && (pathname === "/supervisor/cashbook"));
            return <Link key={`${href}-${label}`} href={href} title={collapsed ? label : undefined} className={`flex items-center rounded-md border-l-[3px] py-2.5 text-[12px] font-medium transition ${collapsed ? "justify-center px-2" : "gap-3 px-3"} ${active ? "border-[#f36f21] bg-white text-[#003b71] shadow-sm" : "border-transparent text-white/90 hover:bg-white/10 hover:text-white"}`}>
              <Icon className="h-[18px] w-[18px] shrink-0" /><span className={collapsed ? "md:hidden" : ""}>{label}</span>
            </Link>;
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          {role === "owner" && <button onClick={() => setCollapsed(v => !v)} className={`mb-2 hidden h-9 items-center rounded-lg text-white/70 hover:bg-white/10 md:flex ${collapsed ? "w-full justify-center" : "w-full gap-2 px-3"}`}>
            <ChevronLeft className={`h-4 w-4 transition ${collapsed ? "rotate-180" : ""}`} />{!collapsed && <span className="text-xs">Collapse</span>}
          </button>}
          {!collapsed && role === "supervisor" && (
            <button type="button" className="mb-2 flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-white/10">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-slate-500"><Users className="h-5 w-5" /></span>
              <span><b className="block text-xs">Welcome,</b><small className="text-xs text-white/90">Supervisor</small></span>
            </button>
          )}
          <LogoutButton compact={collapsed} />
        </div>
      </aside>

      <div className={`min-w-0 transition-all ${collapsed ? "md:pl-[78px]" : role === "supervisor" ? "md:pl-[180px]" : "md:pl-[238px]"}`}>
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#e4eaf1] bg-white px-4 md:px-7">
          <div className="flex items-center gap-3">
            <button aria-label="Open menu" aria-controls="dashboard-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-lg border md:hidden"><Menu className="h-5 w-5" /></button>
            <div className="hidden sm:block"><p className="text-[15px] font-bold text-[#003b71]">Samrudhi KSK</p><p className={`text-xs ${role === "supervisor" ? "italic text-[#597795]" : "text-slate-400"}`}>Petrol Pump Management</p></div>
          </div>
          <div className="flex items-center gap-3">
            <label className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 lg:flex">
              <span aria-hidden="true">📅</span>
              <span>{today}</span>
            </label>
            <div className="h-9 w-px bg-slate-200" />
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#fff2e8] text-[#003b71]"><Users className="h-5 w-5" /></div>
            <div className="hidden text-right sm:block"><p className="text-sm font-bold text-slate-800">{name}</p><p className="text-xs capitalize text-slate-400">{role}</p></div>
          </div>
        </header>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
