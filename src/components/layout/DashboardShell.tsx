"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Banknote, BarChart3, Bell, ChevronLeft, CircleDollarSign,
  ClipboardList, Droplets, Fuel, Gauge, History, LayoutDashboard, Landmark,
  Menu, PackageSearch, ReceiptText, Settings, UserCircle, Users, X,
} from "lucide-react";
import LogoutButton from "@/components/layout/LogoutButton";

const ownerLinks = [
  ["Dashboard", "/owner/dashboard", LayoutDashboard],
  ["Fuel Management", "/owner/fuel-management", Fuel],
  ["Meter Readings", "/owner/meter-readings", Gauge],
  ["Daily Records", "/owner/daily-records", ClipboardList],
  ["Cashbook & Accounts", "/owner/cashbook", Banknote],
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
  ["Fuel Sales", "/supervisor/cashbook", Droplets],
  ["Fuel Price", "/supervisor/fuel-management", Fuel],
  ["Collections", "/supervisor/cashbook", CircleDollarSign],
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
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Array<{ id: string; action: string; recordType: string; reason: string; createdAt: string | null }>>([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const links = role === "owner" ? ownerLinks : supervisorLinks;
  const today = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date());

  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const response = await fetch("/api/notifications");
        const data = await response.json();
        if (!response.ok) return;
        const items = data.notifications ?? [];
        setNotifications(items);
        setNotificationCount(items.length);
      } catch {
        setNotifications([]);
        setNotificationCount(0);
      }
    };
    void loadNotifications();
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f7fb]">
      {mobileOpen && <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/30 md:hidden" />}
      <aside id="dashboard-sidebar" className={`fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden text-white transition-all duration-200 ${role === "supervisor" ? "bg-[linear-gradient(180deg,#052f6f_0%,#052965_48%,#031d47_100%)] shadow-[inset_-1px_0_0_rgba(255,255,255,.06),8px_0_24px_rgba(3,29,71,.14)]" : "bg-[#07552f]"} ${collapsed ? "md:w-[78px]" : role === "supervisor" ? "md:w-[180px]" : "md:w-[238px]"} ${mobileOpen ? "w-[238px]" : "w-[238px] max-md:-translate-x-full"}`}>
        {role === "supervisor" && <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[linear-gradient(115deg,rgba(255,255,255,.09),transparent_38%,rgba(255,255,255,.025)_58%,transparent)]" />}
        <div className={`flex h-[76px] items-center border-b border-white/10 ${collapsed ? "justify-center px-3" : "px-5"}`}>
          <Link href={`/${role}/dashboard`} className="flex items-center gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center ${role === "supervisor" ? "text-[#f5a400]" : "rounded-xl bg-white text-[#006b3c]"}`}><Fuel className="h-10 w-10" /></span>
            {!collapsed && <span><strong className={`block leading-tight ${role === "supervisor" ? "text-[14px] text-white" : "text-[17px]"}`}>Samrudhi KSK</strong><small className={`block text-[10px] ${role === "supervisor" ? "font-bold text-[#ffd22e]" : "text-white/70"}`}>Petrol Pump</small></span>}
          </Link>
          <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="ml-auto md:hidden"><X className="h-5 w-5" /></button>
        </div>
        <nav className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {links.map(([label, href, Icon]) => {
            const active = pathname === href || (href === "/supervisor/cashbook" && (pathname === "/supervisor/cashbook"));
            return <Link key={`${href}-${label}`} href={href} title={collapsed ? label : undefined} className={`flex items-center rounded-md py-2.5 text-[12px] font-medium transition ${collapsed ? "justify-center px-2" : "gap-3 px-3"} ${active ? role === "supervisor" ? "bg-[#287bd5] text-white shadow-sm" : "bg-white text-[#07552f] shadow-sm" : "text-white/90 hover:bg-white/10 hover:text-white"}`}>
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
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#edf1ef] bg-white px-4 md:px-7">
          <div className="flex items-center gap-3">
            <button aria-label="Open menu" aria-controls="dashboard-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-lg border md:hidden"><Menu className="h-5 w-5" /></button>
            <div className="hidden sm:block"><p className={`text-[15px] font-bold ${role === "supervisor" ? "text-[#152d62]" : "text-[#0c4f32]"}`}>Samrudhi KSK</p><p className={`text-xs ${role === "supervisor" ? "italic text-[#3d63a1]" : "text-slate-400"}`}>Petrol Pump Management</p></div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button type="button" onClick={() => setNotificationsOpen(value => !value)} aria-label="View notifications" aria-expanded={notificationsOpen} className="relative grid h-9 w-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100">
                <Bell className="h-5 w-5" />
                {notificationCount > 0 && <span className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{notificationCount > 9 ? "9+" : notificationCount}</span>}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(90vw,360px)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <p className="text-sm font-bold text-slate-800">Recent Notifications</p>
                    {notificationCount > 0 && <button type="button" onClick={() => setNotificationCount(0)} className="text-xs font-bold text-[#006b3c]">Mark all read</button>}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 && <p className="p-5 text-sm text-slate-400">No notifications yet.</p>}
                    {notifications.map(notification => (
                      <div key={notification.id} className="border-b border-slate-100 px-4 py-3 last:border-0">
                        <p className="text-sm font-semibold text-slate-700">{notification.action} · {notification.recordType}</p>
                        {notification.reason && <p className="mt-1 text-xs text-slate-500">{notification.reason}</p>}
                        {notification.createdAt && <p className="mt-1 text-[10px] text-slate-400">{new Date(notification.createdAt).toLocaleString("en-IN")}</p>}
                      </div>
                    ))}
                  </div>
                  <Link href={`/${role}/dashboard#recent-activities`} onClick={() => setNotificationsOpen(false)} className="block border-t border-slate-100 px-4 py-3 text-center text-xs font-bold text-[#006b3c]">View recent activities</Link>
                </div>
              )}
            </div>
            <label className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 lg:flex">
              <span aria-hidden="true">📅</span>
              <span>{today}</span>
            </label>
            <div className="h-9 w-px bg-slate-200" />
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#e8f4ed] text-[#006b3c]"><Users className="h-5 w-5" /></div>
            <div className="hidden text-right sm:block"><p className="text-sm font-bold text-slate-800">{name}</p><p className="text-xs capitalize text-slate-400">{role}</p></div>
          </div>
        </header>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
