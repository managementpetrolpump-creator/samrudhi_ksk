import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import StatCard from "@/components/ui/StatCard";
import SalesChart from "@/features/dashboard/components/SalesChart";
import Link from "next/link";
import { ClipboardPlus, Gauge, Landmark, BarChart3, Banknote, WalletCards, Droplets, CircleDollarSign } from "lucide-react";
import { money } from "@/lib/format";
import connectDB from "@/server/db/mongodb";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import PumpSettings from "@/server/models/PumpSettings";
import DashboardBanner from "@/features/dashboard/components/DashboardBanner";
import DailyExpense from "@/server/models/DailyExpense";
import Party from "@/server/models/Party";
import PartyPayment from "@/server/models/PartyPayment";
import IndianOilDashboardSummary from "@/features/indian-oil/components/IndianOilDashboardSummary";
import { resolveCurrentCounterBalancePaise } from "@/lib/calculations";

export const dynamic = "force-dynamic";

export default async function OwnerDashboard() {
  const user = await requireRole("owner");
  await connectDB();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [record, latestRecord, records, deposits, settings, partyMetrics] = await Promise.all([
    DailyRecord.findOne({ dateKey: today }),
    DailyRecord.findOne().sort({ dateKey: -1 }),
    DailyRecord.find().sort({ dateKey: -1 }).limit(7).select("dateKey readings totalFuelSalesPaise").lean(),
    BankDeposit.find().sort({ depositDate: -1 }).limit(5).select("depositDate amountPaise source").lean(),
    PumpSettings.findOne({ key:"main" }).select("initialCounterCashPaise msPricePaise hsdPricePaise"),
    (async () => {
      const monthPrefix = today.slice(0, 7);
      const [todayExpenses, monthlyExpenses, parties, payments] = await Promise.all([
        DailyExpense.find({ dateKey: today, deletedAt: { $exists: false } }).select("amountPaise").lean(),
        DailyExpense.find({ dateKey: { $gte: `${monthPrefix}-01`, $lte: today }, deletedAt: { $exists: false } }).select("amountPaise").lean(),
        Party.find({}).select("outstandingPaise advancePaise status").lean(),
        PartyPayment.find({ reversedAt: { $exists: false }, dateKey: { $gte: `${monthPrefix}-01`, $lte: today } }).select("amountPaise").lean(),
      ]);
      return {
        todayExpensePaise: todayExpenses.reduce((sum, item) => sum + item.amountPaise, 0),
        monthlyExpensePaise: monthlyExpenses.reduce((sum, item) => sum + item.amountPaise, 0),
        totalOutstandingPaise: parties.reduce((sum, party) => sum + party.outstandingPaise, 0),
        totalAdvancePaise: parties.reduce((sum, party) => sum + (party.advancePaise || 0), 0),
        paymentsPaise: payments.reduce((sum, payment) => sum + payment.amountPaise, 0),
        pending: parties.filter(party => party.status === "open" && party.outstandingPaise > 0).length,
        settled: parties.filter(party => party.status === "closed").length,
      };
    })(),
  ]);
  const chart = [...records].reverse().map(r => ({
    date: r.dateKey.slice(5),
    MS: r.readings?.MS?.totalSalesPaise ? r.readings.MS.totalSalesPaise / 100 : 0,
    HSD: r.readings?.HSD?.totalSalesPaise ? r.readings.HSD.totalSalesPaise / 100 : 0,
  }));
  const meterRecord = record ?? latestRecord;
  const counterBalancePaise = resolveCurrentCounterBalancePaise(
    record?.closingCounterCashPaise,
    latestRecord?.closingCounterCashPaise,
    settings?.initialCounterCashPaise,
  );
  const msPrice = meterRecord?.readings?.MS?.sellingPrice ?? ((settings?.msPricePaise ?? 0)/100);
  const hsdPrice = meterRecord?.readings?.HSD?.sellingPrice ?? ((settings?.hsdPricePaise ?? 0)/100);
  const d1MS = meterRecord?.dispenserReadings?.find(reading => reading.dispenserNumber === 1 && reading.fuelType === "MS");
  const d1HSD = meterRecord?.dispenserReadings?.find(reading => reading.dispenserNumber === 1 && reading.fuelType === "HSD");
  const d2MS = meterRecord?.dispenserReadings?.find(reading => reading.dispenserNumber === 2 && reading.fuelType === "MS");
  const d2HSD = meterRecord?.dispenserReadings?.find(reading => reading.dispenserNumber === 2 && reading.fuelType === "HSD");
  return <DashboardShell role="owner" name={user.name}>
    <DashboardBanner role="owner" name={user.name} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard tone="green" title="Today's Total Sales" value={money((record?.totalFuelSalesPaise ?? 0)/100)} note="Fuel sales" />
      <StatCard tone="blue" title="MS (Petrol) Sold" value={`${record?.readings?.MS?.litresSold?.toFixed(0) ?? "0"} L`} note={money((record?.readings?.MS?.totalSalesPaise ?? 0)/100)} />
      <StatCard tone="orange" title="HSD (Diesel) Sold" value={`${record?.readings?.HSD?.litresSold?.toFixed(0) ?? "0"} L`} note={money((record?.readings?.HSD?.totalSalesPaise ?? 0)/100)} />
      <StatCard tone="purple" title="Counter Balance" value={money(counterBalancePaise / 100)} note="Available cash" />
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      {[["Today's Expenses", money(partyMetrics.todayExpensePaise / 100)],["Monthly Expenses", money(partyMetrics.monthlyExpensePaise / 100)],["Party Outstanding", money(partyMetrics.totalOutstandingPaise / 100)],["Available Advances", money(partyMetrics.totalAdvancePaise / 100)],["Payments Received", money(partyMetrics.paymentsPaise / 100)],["Pending Parties", String(partyMetrics.pending)],["Settled Parties", String(partyMetrics.settled)]].map(([label, value]) => <section key={label} className="app-card px-3 py-3"><p className="text-[11px] font-bold text-slate-400">{label}</p><p className="mt-1 text-base font-black text-slate-800">{value}</p></section>)}
    </div>
    <IndianOilDashboardSummary href="/owner/cashbook#indian-oil-account" />
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_1.05fr_.8fr]">
      <section className="app-card p-4">
        <h2 className="font-bold text-slate-800">Fuel Meter Overview</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {[
            { label: "Dispenser 1 · Petrol", color: "#2f80ed", reading: d1MS, price: d1MS?.sellingPrice ?? msPrice },
            { label: "Dispenser 1 · Diesel", color: "#f59e0b", reading: d1HSD, price: d1HSD?.sellingPrice ?? hsdPrice },
            { label: "Dispenser 2 · Petrol", color: "#2f80ed", reading: d2MS, price: d2MS?.sellingPrice ?? msPrice },
            { label: "Dispenser 2 · Diesel", color: "#f59e0b", reading: d2HSD, price: d2HSD?.sellingPrice ?? hsdPrice },
          ].map(({ label, color, reading, price }) => (
            <div key={label} className="rounded-lg p-3" style={{background:`${color}12`,border:`1px solid ${color}30`}}>
              <p className="text-sm font-bold" style={{color}}>{label}</p>
              <div className="mt-3 space-y-1 text-xs"><p className="flex justify-between"><span>Opening</span><b>{reading?.opening.toFixed(2) ?? "0"}</b></p><p className="flex justify-between"><span>Closing</span><b>{reading?.closing.toFixed(2) ?? "0"}</b></p><p className="flex justify-between"><span>Litres sold</span><b>{reading?.litresSold.toFixed(2) ?? "0"}</b></p><p className="flex justify-between"><span>Price/L</span><b>{money(price)}</b></p></div>
            </div>
          ))}
        </div>
      </section>
      <section className="app-card p-4"><div className="flex items-center justify-between"><h2 className="font-bold text-slate-800">Sales Trend</h2><span className="text-xs text-slate-400">Recent days</span></div><SalesChart data={chart}/></section>
      <section className="app-card p-4">
        <h2 className="font-bold text-slate-800">Quick Actions</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link href="/owner/daily-records" className="grid min-h-24 place-items-center rounded-xl border border-slate-100 bg-slate-50 p-3 text-center text-xs font-bold hover:border-[#006b3c]"><ClipboardPlus className="mb-2 h-7 w-7 text-[#006b3c]"/>Daily Records</Link>
          <Link href="/owner/deposits" className="grid min-h-24 place-items-center rounded-xl border border-slate-100 bg-slate-50 p-3 text-center text-xs font-bold hover:border-[#006b3c]"><Landmark className="mb-2 h-7 w-7 text-[#2f80ed]"/>Bank Deposit</Link>
          <Link href="/owner/meter-readings" className="grid min-h-24 place-items-center rounded-xl border border-slate-100 bg-slate-50 p-3 text-center text-xs font-bold hover:border-[#006b3c]"><Gauge className="mb-2 h-7 w-7 text-[#8b5cf6]"/>Closing Reading</Link>
          <Link href="/owner/reports" className="grid min-h-24 place-items-center rounded-xl border border-slate-100 bg-slate-50 p-3 text-center text-xs font-bold hover:border-[#006b3c]"><BarChart3 className="mb-2 h-7 w-7 text-[#22a06b]"/>Reports</Link>
        </div>
      </section>
    </div>
    <div className="mt-5 grid gap-5 xl:grid-cols-[.75fr_1fr_.75fr]">
      <section className="app-card p-5">
        <h2 className="font-bold text-slate-800">Today&apos;s Collection Summary</h2>
        <div className="mt-4 space-y-3">
          <SummaryLine icon={<Banknote className="h-4 w-4"/>} label="Cash Collection" value={money((record?.cashCollectionPaise ?? 0)/100)} tone="green"/>
          <SummaryLine icon={<WalletCards className="h-4 w-4"/>} label="Online Collection" value={money((record?.onlineCollectionPaise ?? 0)/100)} tone="purple"/>
          <SummaryLine icon={<Landmark className="h-4 w-4"/>} label="Bank Deposits" value={money(deposits.filter(d=>d.source==="cash").reduce((sum,d)=>sum+d.amountPaise,0)/100)} tone="blue"/>
          <SummaryLine icon={<CircleDollarSign className="h-4 w-4"/>} label="Cash in Counter" value={money(counterBalancePaise / 100)} tone="orange"/>
        </div>
      </section>
      <section id="recent-activities" className="app-card p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-bold text-slate-800">Recent Activities</h2><Link href="/owner/daily-records" className="text-xs font-bold text-[#006b3c]">View All →</Link></div>
        <div className="divide-y">
          {records.slice(0,4).map(r=><div key={r.dateKey} className="flex items-center justify-between py-3"><div className="flex items-center gap-3"><span className="h-2 w-2 rounded-full bg-[#22a06b]"/><div><p className="text-xs font-bold">Daily entry completed</p><p className="text-[11px] text-slate-400">{r.dateKey}</p></div></div><b className="text-xs">{money(r.totalFuelSalesPaise/100)}</b></div>)}
          {deposits.slice(0,2).map((d,index)=><div key={`${d.depositDate}-${index}`} className="flex items-center justify-between py-3"><div className="flex items-center gap-3"><span className="h-2 w-2 rounded-full bg-[#8b5cf6]"/><div><p className="text-xs font-bold">Bank deposit recorded</p><p className="text-[11px] text-slate-400">{new Date(d.depositDate).toLocaleDateString("en-IN")}</p></div></div><b className="text-xs">{money(d.amountPaise/100)}</b></div>)}
          {records.length===0&&deposits.length===0&&<p className="py-8 text-center text-sm text-slate-400">No recent activities</p>}
        </div>
      </section>
      <section className="relative min-h-[210px] overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#59b8ce,#1c7fa2)] p-5 text-white shadow-sm">
        <div className="absolute inset-0 bg-[url('/images/petrol-pump.jpg')] bg-cover bg-right-bottom opacity-20" />
        <div className="relative"><p className="text-lg font-bold">Fuel Forward</p><p className="text-sm text-white/80">Manage smarter</p><div className="mt-10"><Droplets className="h-10 w-10"/><p className="mt-3 text-xl font-bold">Samrudhi KSK</p></div></div>
      </section>
    </div>
  </DashboardShell>;
}

function SummaryLine({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "green"|"purple"|"blue"|"orange" }) {
  const tones = {
    green: "bg-green-100 text-green-700",
    purple: "bg-purple-100 text-purple-700",
    blue: "bg-blue-100 text-blue-700",
    orange: "bg-orange-100 text-orange-700",
  };
  return <div className="flex items-center justify-between"><div className="flex items-center gap-3"><span className={`grid h-9 w-9 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span><span className="text-sm text-slate-600">{label}</span></div><b className="text-sm">{value}</b></div>;
}
