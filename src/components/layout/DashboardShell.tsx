"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Banknote, BarChart3, ChevronLeft, ClipboardList, Fuel, Gauge, History,
  LayoutDashboard, Landmark, Menu, PackageSearch, Settings, Users, WalletCards, X,
} from "lucide-react";
import LogoutButton from "@/components/layout/LogoutButton";

const ownerLinks = [
  ["Dashboard", "/owner/dashboard", LayoutDashboard],
  ["Fuel Management", "/owner/fuel-management", Fuel],
  ["Meter Readings", "/owner/meter-readings", Gauge],
  ["Daily Records", "/owner/daily-records", ClipboardList],
  ["Cashbook & Accounts", "/owner/cashbook", Banknote],
  ["Bank Deposits", "/owner/deposits", Landmark],
  ["Stock & Price", "/owner/stock", PackageSearch],
  ["Employees", "/owner/employees", Users],
  ["Salary Records", "/owner/salaries", WalletCards],
  ["Reports", "/owner/reports", BarChart3],
  ["User Management", "/owner/users", Users],
  ["Settings", "/owner/settings", Settings],
  ["Audit History", "/owner/audit", History],
] as const;

const supervisorLinks = [
  ["Dashboard", "/supervisor/dashboard", LayoutDashboard],
  ["Fuel Management", "/supervisor/fuel-management", Fuel],
  ["Daily Entry", "/supervisor/daily-entry", ClipboardList],
  ["Cashbook & Accounts", "/supervisor/cashbook", Banknote],
  ["Bank Deposits", "/supervisor/deposits", Landmark],
  ["Stock & Price", "/supervisor/stock", PackageSearch],
  ["Employees", "/supervisor/employees", Users],
  ["Salary Records", "/supervisor/salaries", WalletCards],
  ["Reports", "/supervisor/reports", BarChart3],
] as const;

export default function DashboardShell({ role, name, children }: { role: "owner" | "supervisor"; name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const links = role === "owner" ? ownerLinks : supervisorLinks;
  const today = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <div className="min-h-screen bg-[#f5f8fa]">
      {mobileOpen && <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/30 md:hidden" />}
      <aside id="dashboard-sidebar" className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#07552f] text-white transition-all duration-200 ${collapsed ? "md:w-[78px]" : "md:w-[238px]"} ${mobileOpen ? "w-[238px]" : "w-[238px] max-md:-translate-x-full"}`}>
        <div className={`flex h-[76px] items-center border-b border-white/10 ${collapsed ? "justify-center px-3" : "px-5"}`}>
          <Link href={`/${role}/dashboard`} className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#006b3c]"><Fuel className="h-6 w-6" /></span>
            {!collapsed && <span><strong className="block text-[17px] leading-tight">Samrudhi KSK</strong><small className="text-[11px] text-white/70">Petrol Pump Management</small></span>}
          </Link>
          <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="ml-auto md:hidden"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {links.map(([label, href, Icon]) => {
            const active = pathname === href;
            return <Link key={`${href}-${label}`} href={href} title={collapsed ? label : undefined} className={`flex items-center rounded-lg py-2.5 text-[13px] font-medium transition ${collapsed ? "justify-center px-2" : "gap-3 px-3"} ${active ? "bg-white text-[#07552f] shadow-sm" : "text-white/85 hover:bg-white/10 hover:text-white"}`}>
              <Icon className="h-[18px] w-[18px] shrink-0" /><span className={collapsed ? "md:hidden" : ""}>{label}</span>
            </Link>;
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <button onClick={() => setCollapsed(v => !v)} className={`mb-2 hidden h-9 items-center rounded-lg text-white/70 hover:bg-white/10 md:flex ${collapsed ? "w-full justify-center" : "w-full gap-2 px-3"}`}>
            <ChevronLeft className={`h-4 w-4 transition ${collapsed ? "rotate-180" : ""}`} />{!collapsed && <span className="text-xs">Collapse</span>}
          </button>
          <LogoutButton compact={collapsed} />
        </div>
      </aside>

      <div className={`min-w-0 transition-all ${collapsed ? "md:pl-[78px]" : "md:pl-[238px]"}`}>
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#edf1ef] bg-white px-4 md:px-7">
          <div className="flex items-center gap-3">
            <button aria-label="Open menu" aria-controls="dashboard-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-lg border md:hidden"><Menu className="h-5 w-5" /></button>
            <div className="hidden sm:block"><p className="text-[15px] font-bold text-[#0c4f32]">Samrudhi KSK</p><p className="text-xs text-slate-400">Petrol Pump Management</p></div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 lg:block">{today}</div>
            <div className="h-9 w-px bg-slate-200" />
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#e8f4ed] text-[#006b3c]"><Users className="h-5 w-5" /></div>
            <div className="hidden text-right sm:block"><p className="text-sm font-bold text-slate-800">{name}</p><p className="text-xs capitalize text-slate-400">{role}</p></div>
          </div>
        </header>
        <main className="p-4 md:p-7">{children}</main>
      </div>
    </div>
  );
}
