import Link from "next/link";
import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import { ClipboardPlus, Landmark, Gauge, BarChart3, Banknote, WalletCards } from "lucide-react";
import connectDB from "@/server/db/mongodb";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import { money } from "@/lib/format";
import SalesChart from "@/features/dashboard/components/SalesChart";
import DashboardBanner from "@/features/dashboard/components/DashboardBanner";
import PumpSettings from "@/server/models/PumpSettings";

export default async function SupervisorDashboard() {
  const user = await requireRole("supervisor");
  await connectDB();
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date());
  const [record,deposits,recent,settings]=await Promise.all([
    DailyRecord.findOne({dateKey:today}),
    BankDeposit.find({dateKey:today}).sort({createdAt:-1}).select("bankName referenceNumber amountPaise").lean(),
    DailyRecord.find().sort({dateKey:-1}).limit(7).select("dateKey readings").lean(),
    PumpSettings.findOne({key:"main"}).select("initialCounterCashPaise"),
  ]);
  const chart=[...recent].reverse().map(r=>({date:r.dateKey.slice(5),MS:(r.readings?.MS?.totalSalesPaise??0)/100,HSD:(r.readings?.HSD?.totalSalesPaise??0)/100}));
  return <DashboardShell role="supervisor" name={user.name}>
    <DashboardBanner role="supervisor" name={user.name}/>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl bg-[#006b3c] p-5 text-white"><p className="text-sm opacity-90">Today&apos;s Fuel Sales</p><p className="mt-2 text-2xl font-bold">{money((record?.totalFuelSalesPaise||0)/100)}</p></div>
      <div className="rounded-xl bg-[#2f80ed] p-5 text-white"><p className="text-sm opacity-90">MS (Petrol) Sold</p><p className="mt-2 text-2xl font-bold">{(record?.readings?.MS?.litresSold||0).toFixed(0)} L</p></div>
      <div className="rounded-xl bg-[#f59e0b] p-5 text-white"><p className="text-sm opacity-90">HSD (Diesel) Sold</p><p className="mt-2 text-2xl font-bold">{(record?.readings?.HSD?.litresSold||0).toFixed(0)} L</p></div>
      <div className="rounded-xl bg-[#8b5cf6] p-5 text-white"><p className="text-sm opacity-90">Counter Balance</p><p className="mt-2 text-2xl font-bold">{money((record?.closingCounterCashPaise||settings?.initialCounterCashPaise||0)/100)}</p></div>
    </div>
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_1.05fr_.8fr]">
      <section className="app-card p-4"><h2 className="font-bold text-slate-800">Fuel Meter Overview</h2><div className="mt-3 grid grid-cols-2 gap-3"><MeterCard label="MS (Petrol)" color="#2f80ed" opening={record?.readings?.MS?.opening} closing={record?.readings?.MS?.closing} litres={record?.readings?.MS?.litresSold}/><MeterCard label="HSD (Diesel)" color="#f59e0b" opening={record?.readings?.HSD?.opening} closing={record?.readings?.HSD?.closing} litres={record?.readings?.HSD?.litresSold}/></div></section>
      <section className="app-card p-4"><div className="flex items-center justify-between"><h2 className="font-bold text-slate-800">Sales Trend</h2><span className="text-xs text-slate-400">Recent days</span></div><SalesChart data={chart}/></section>
      <section className="app-card p-4"><h2 className="font-bold text-slate-800">Quick Actions</h2><div className="mt-4 grid grid-cols-2 gap-3"><QuickAction href="/supervisor/daily-entry" label="Daily Entry" icon={<ClipboardPlus/>} /><QuickAction href="/supervisor/deposits" label="Bank Deposit" icon={<Landmark/>} /><QuickAction href="/supervisor/daily-entry" label="Closing Reading" icon={<Gauge/>} /><QuickAction href="/supervisor/cashbook" label="Cashbook" icon={<BarChart3/>} /></div></section>
    </div>
    <div className="mt-5 grid gap-5 xl:grid-cols-[.75fr_1fr_.75fr]">
      <section className="app-card p-5"><h2 className="font-bold">Today&apos;s Collection Summary</h2><div className="mt-4 space-y-3"><CollectionLine icon={<Banknote/>} label="Cash Collection" value={money((record?.cashCollectionPaise||0)/100)} tone="green"/><CollectionLine icon={<WalletCards/>} label="Online Collection" value={money((record?.onlineCollectionPaise||0)/100)} tone="purple"/><CollectionLine icon={<Landmark/>} label="Bank Deposits" value={money(deposits.reduce((sum,d)=>sum+d.amountPaise,0)/100)} tone="blue"/></div></section>
      <section className="app-card p-5"><h2 className="font-bold">Today&apos;s Deposits</h2>{deposits.length===0?<p className="py-8 text-center text-sm text-slate-400">No deposits recorded for today.</p>:<div className="mt-3 divide-y">{deposits.map(d=><div key={d._id.toString()} className="flex items-center justify-between py-3"><div><p className="text-xs font-bold">{d.bankName}</p><p className="text-[11px] text-slate-400">{d.referenceNumber||"No reference"}</p></div><b className="text-xs">{money(d.amountPaise/100)}</b></div>)}</div>}</section>
      <section className="relative min-h-[210px] overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#59b8ce,#1c7fa2)] p-5 text-white"><div className="absolute inset-0 bg-[url('/images/petrol-pump.jpg')] bg-cover bg-right-bottom opacity-20"/><div className="relative"><p className="text-lg font-bold">Fuel Forward</p><p className="text-sm text-white/80">Manage smarter</p><p className="mt-16 text-xl font-bold">Samrudhi KSK</p></div></section>
    </div>
  </DashboardShell>;
}

function MeterCard({label,color,opening,closing,litres}:{label:string;color:string;opening?:number;closing?:number;litres?:number}){return <div className="rounded-lg p-3" style={{background:`${color}12`,border:`1px solid ${color}30`}}><p className="text-sm font-bold" style={{color}}>{label}</p><div className="mt-3 space-y-1 text-xs"><p className="flex justify-between"><span>Opening</span><b>{opening?.toFixed(2)||"0"}</b></p><p className="flex justify-between"><span>Closing</span><b>{closing?.toFixed(2)||"0"}</b></p><p className="mt-2 rounded bg-white px-2 py-2 text-center font-bold" style={{color}}>{litres?.toFixed(0)||"0"} L Sold</p></div></div>}
function QuickAction({href,label,icon}:{href:string;label:string;icon:React.ReactNode}){return <Link href={href} className="grid min-h-24 place-items-center rounded-xl border border-slate-100 bg-slate-50 p-3 text-center text-xs font-bold hover:border-[#006b3c]"><span className="mb-2 text-[#006b3c] [&>svg]:h-7 [&>svg]:w-7">{icon}</span>{label}</Link>}
function CollectionLine({icon,label,value,tone}:{icon:React.ReactNode;label:string;value:string;tone:"green"|"purple"|"blue"}){const tones={green:"bg-green-100 text-green-700",purple:"bg-purple-100 text-purple-700",blue:"bg-blue-100 text-blue-700"};return <div className="flex items-center justify-between"><div className="flex items-center gap-3"><span className={`grid h-9 w-9 place-items-center rounded-lg [&>svg]:h-4 [&>svg]:w-4 ${tones[tone]}`}>{icon}</span><span className="text-sm text-slate-600">{label}</span></div><b className="text-sm">{value}</b></div>}
