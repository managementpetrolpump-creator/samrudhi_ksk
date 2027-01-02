import Link from "next/link";
import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import {
  BarChart3, Banknote, ClipboardPlus, Clock3, Fuel, Landmark,
  ReceiptIndianRupee, Scale, Users, WalletCards, Zap,
} from "lucide-react";
import connectDB from "@/server/db/mongodb";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import AuditLog, { AUDIT_ACTIVITY_FILTER } from "@/server/models/AuditLog";
import SalaryRecord from "@/server/models/SalaryRecord";
import DailyExpense from "@/server/models/DailyExpense";
import Party from "@/server/models/Party";
import PartyPayment from "@/server/models/PartyPayment";
import PumpSettings from "@/server/models/PumpSettings";
import { money } from "@/lib/format";
import SalesChart from "@/features/dashboard/components/SalesChart";
import DashboardBanner from "@/features/dashboard/components/DashboardBanner";
import IndianOilDashboardSummary from "@/features/indian-oil/components/IndianOilDashboardSummary";
import { getPumpAccountBalance } from "@/server/services/pump-account";

export const dynamic = "force-dynamic";

export default async function SupervisorDashboard() {
  const user = await requireRole("supervisor");
  await connectDB();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [record, deposits, recent, settings, auditLogs, salaries, expenseData, pumpAccountBalance] = await Promise.all([
    DailyRecord.findOne({ dateKey: today }),
    BankDeposit.find({ dateKey: today }).sort({ createdAt: -1 }).select("bankName referenceNumber amountPaise").lean(),
    DailyRecord.find().sort({ dateKey: -1 }).limit(31).select("dateKey readings status").lean(),
    PumpSettings.findOne({ key: "main" }).select("initialCounterCashPaise msPricePaise hsdPricePaise"),
    AuditLog.find(AUDIT_ACTIVITY_FILTER).sort({ createdAt: -1 }).limit(6).select("action recordType createdAt").lean(),
    SalaryRecord.find({
      paymentDate: {
        $gte: new Date(`${today}T00:00:00+05:30`),
        $lt: new Date(`${today}T23:59:59+05:30`),
      },
    }).select("paidAmountPaise").lean(),
    (async () => {
      const monthPrefix = today.slice(0, 7);
      const [todayExpenses, monthlyExpenses, parties, payments] = await Promise.all([
        DailyExpense.find({ dateKey: today, deletedAt: { $exists: false } }).select("amountPaise").lean(),
        DailyExpense.find({ dateKey: { $gte: `${monthPrefix}-01`, $lte: today }, deletedAt: { $exists: false } }).select("amountPaise").lean(),
        Party.find({}).select("outstandingPaise advancePaise status").lean(),
        PartyPayment.find({ reversedAt: { $exists: false }, dateKey: { $gte: `${monthPrefix}-01`, $lte: today } }).select("amountPaise dateKey").lean(),
      ]);
      return {
        todayExpensePaise: todayExpenses.reduce((sum, expense) => sum + expense.amountPaise, 0),
        monthlyExpensePaise: monthlyExpenses.reduce((sum, expense) => sum + expense.amountPaise, 0),
        totalOutstandingPaise: parties.reduce((sum, party) => sum + party.outstandingPaise, 0),
        totalAdvancePaise: parties.reduce((sum, party) => sum + ((party as { advancePaise?: number }).advancePaise ?? 0), 0),
        totalPaymentsPaise: payments.reduce((sum, payment) => sum + payment.amountPaise, 0),
        pendingParties: parties.filter(party => party.status === "open" && party.outstandingPaise > 0).length,
        settledTransactions: parties.filter(party => party.status === "closed").length,
      };
    })(),
    getPumpAccountBalance(),
  ]);

  const chart = [...recent].reverse().map(item => ({
    date: item.dateKey.slice(8),
    MS: item.readings?.MS?.litresSold || 0,
    HSD: item.readings?.HSD?.litresSold || 0,
  }));
  const msLitres = record?.readings?.MS?.litresSold || 0;
  const hsdLitres = record?.readings?.HSD?.litresSold || 0;
  const d1MS = record?.dispenserReadings?.find(reading => reading.dispenserNumber === 1 && reading.fuelType === "MS");
  const d1HSD = record?.dispenserReadings?.find(reading => reading.dispenserNumber === 1 && reading.fuelType === "HSD");
  const d2MS = record?.dispenserReadings?.find(reading => reading.dispenserNumber === 2 && reading.fuelType === "MS");
  const d2HSD = record?.dispenserReadings?.find(reading => reading.dispenserNumber === 2 && reading.fuelType === "HSD");
  const msPrice = record?.readings?.MS?.sellingPrice ?? (settings?.msPricePaise ?? 0) / 100;
  const hsdPrice = record?.readings?.HSD?.sellingPrice ?? (settings?.hsdPricePaise ?? 0) / 100;
  const revenue = record?.totalFuelSalesPaise || 0;
  const openingCash = record?.openingCounterCashPaise || settings?.initialCounterCashPaise || 0;
  const todayDeposits = deposits.reduce((sum, deposit) => sum + deposit.amountPaise, 0);
  const todayExpenses = salaries.reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
  const closingCash = record?.closingCounterCashPaise
    ?? openingCash + (record?.cashCollectionPaise || 0) - todayDeposits - todayExpenses;
  const cashCollection = record?.cashCollectionPaise || 0;
  const onlineCollection = record?.onlineCollectionPaise || 0;
  const submitted = Boolean(record);

  return (
    <DashboardShell role="supervisor" name={user.name}>
      <DashboardBanner role="supervisor" name={user.name} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={<Fuel />} tone="blue" label="Total Petrol Sales" value={`${msLitres.toFixed(0)} L`} change="+4%" />
        <MetricCard icon={<Fuel />} tone="green" label="Total Diesel Sales" value={`${hsdLitres.toFixed(0)} L`} change="+6%" />
        <MetricCard icon={<ReceiptIndianRupee />} tone="orange" label="Total Revenue" value={money(revenue / 100)} change="+5%" />
        <MetricCard icon={<WalletCards />} tone="purple" label="Counter Balance" value={money(closingCash / 100)} />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
        <SmallMetric label="Today's Expenses" value={money(expenseData.todayExpensePaise / 100)} />
        <SmallMetric label="Monthly Expenses" value={money(expenseData.monthlyExpensePaise / 100)} />
        <SmallMetric label="Party Outstanding" value={money(expenseData.totalOutstandingPaise / 100)} />
        <SmallMetric label="Available Advances" value={money(expenseData.totalAdvancePaise / 100)} />
        <SmallMetric label="Payments Received" value={money(expenseData.totalPaymentsPaise / 100)} />
        <SmallMetric label="Pending Parties" value={String(expenseData.pendingParties)} />
        <SmallMetric label="Settled Parties" value={String(expenseData.settledTransactions)} />
      </div>

      <IndianOilDashboardSummary href="/supervisor/cashbook#indian-oil-account" />

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1fr_0.78fr]">
        <section className="app-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><ClipboardPlus className="h-5 w-5 text-orange-500" /> Today&apos;s Daily Entry</h2>
            <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${submitted ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
              {submitted ? "Submitted" : "Pending"}
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <DispenserCard title="Dispenser 1 - Petrol (MS)" tone="green" opening={d1MS?.opening} closing={d1MS?.closing} litres={d1MS?.litresSold || 0} sales={d1MS?.totalSalesPaise || 0} price={d1MS?.sellingPrice ?? msPrice} />
            <DispenserCard title="Dispenser 1 - Diesel (HSD)" tone="blue" opening={d1HSD?.opening} closing={d1HSD?.closing} litres={d1HSD?.litresSold || 0} sales={d1HSD?.totalSalesPaise || 0} price={d1HSD?.sellingPrice ?? hsdPrice} />
            <DispenserCard title="Dispenser 2 - Petrol (MS)" tone="green" opening={d2MS?.opening} closing={d2MS?.closing} litres={d2MS?.litresSold || 0} sales={d2MS?.totalSalesPaise || 0} price={d2MS?.sellingPrice ?? msPrice} />
            <DispenserCard title="Dispenser 2 - Diesel (HSD)" tone="blue" opening={d2HSD?.opening} closing={d2HSD?.closing} litres={d2HSD?.litresSold || 0} sales={d2HSD?.totalSalesPaise || 0} price={d2HSD?.sellingPrice ?? hsdPrice} />
          </div>
        </section>

        <section className="app-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><BarChart3 className="h-5 w-5 text-blue-600" /> Sales Overview</h2>
          </div>
          <SalesChart data={chart} />
        </section>

        <section className="app-card p-4">
          <h2 className="flex items-center gap-2 font-bold text-slate-800"><Scale className="h-5 w-5 text-violet-600" /> Petrol Pump Account Balance</h2>
          <div className="mt-4 space-y-3 text-sm">
            <BalanceLine
              label="Opening balance"
              value={pumpAccountBalance.openingBalance ? money(pumpAccountBalance.openingBalance.amountPaise / 100) : "Not set"}
            />
            <BalanceLine label="Money added" value={money(pumpAccountBalance.totalMoneyInPaise / 100)} />
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg border border-green-100 bg-green-50 px-3 py-2 text-sm font-bold text-green-700">
            <span>Current pump account balance</span><span>{money(pumpAccountBalance.currentBalancePaise / 100)}</span>
          </div>
          <Link href="/supervisor/cashbook#pump-account" className="mt-3 inline-block text-sm font-semibold text-[#006b3c] hover:underline">
            View or update pump account
          </Link>
        </section>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_0.72fr_0.72fr]">
        <section className="app-card p-4">
          <h2 className="flex items-center gap-2 font-bold text-slate-800"><Banknote className="h-5 w-5 text-amber-500" /> Collections Summary</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <CollectionCard label="Cash" value={money(cashCollection / 100)} color="green" />
            <CollectionCard label="UPI / Online" value={money(onlineCollection / 100)} color="orange" />
            <CollectionCard label="Bank Deposits" value={money(todayDeposits / 100)} color="violet" />
          </div>
        </section>

        <section className="app-card p-4">
          <h2 className="flex items-center gap-2 font-bold text-slate-800"><Banknote className="h-5 w-5 text-green-600" /> Bank Deposit</h2>
          <div className="mt-4 space-y-3">
            {deposits.length === 0
              ? <p className="rounded-lg bg-slate-50 py-8 text-center text-xs text-slate-400">No deposits today</p>
              : deposits.slice(0, 3).map(deposit => (
                <div key={`${deposit.bankName}-${deposit.referenceNumber}`} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <div><p className="text-xs font-bold">{deposit.bankName}</p><p className="text-[10px] text-slate-400">{deposit.referenceNumber || "No reference"}</p></div>
                  <b className="text-xs">{money(deposit.amountPaise / 100)}</b>
                </div>
              ))}
          </div>
        </section>

        <section className="app-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><Zap className="h-5 w-5 text-orange-500" /> Quick Actions</h2>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <QuickAction href="/supervisor/daily-entry" label="New Daily Entry" icon={<ClipboardPlus />} />
            <QuickAction href="/supervisor/deposits" label="Add Deposit" icon={<Landmark />} />
            <QuickAction href="/supervisor/employees" label="Employees" icon={<Users />} />
            <QuickAction href="/supervisor/reports" label="View Reports" icon={<BarChart3 />} />
          </div>
        </section>
      </div>

      <div id="recent-activities" className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="app-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><Clock3 className="h-5 w-5 text-slate-600" /> Recent Activities</h2>
            <Link href="/supervisor/reports" className="rounded-full border px-3 py-1 text-[11px] font-bold text-slate-600 hover:border-green-600 hover:text-green-700">View All</Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {auditLogs.length === 0
              ? <ActivityLine color="green" title="Dashboard ready" detail="Live operations overview is available" />
              : auditLogs.slice(0, 4).map((log, index) => (
                <ActivityLine key={`${log.recordType}-${log.createdAt?.toString()}-${index}`} color={index % 2 === 0 ? "green" : "blue"} title={`${log.action} ${log.recordType}`} detail={log.createdAt ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(log.createdAt) : "Recently"} />
              ))}
          </div>
        </section>

        <section className="relative min-h-[210px] overflow-hidden rounded-2xl bg-[#083f67] text-white shadow-[0_8px_24px_rgba(31,55,75,.12)]">
          <div className="absolute inset-0 bg-[url('/images/petrol-pump.jpg')] bg-cover bg-center opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#082f5d]/95 via-[#083f67]/80 to-[#082f5d]/50" />
          <div className="relative flex h-full min-h-[210px] items-center gap-5 px-6">
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full border-4 border-white/20 bg-white/10"><Fuel className="h-11 w-11" /></div>
            <div>
              <p className="text-2xl font-bold">Samrudhi KSK Petrol Pump</p>
              <p className="mt-2 text-sm font-semibold text-yellow-300">Smart Management for a Successful Business</p>
            </div>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}

function SmallMetric({ label, value }: { label: string; value: string }) {
  return <section className="app-card px-3 py-3"><p className="text-[11px] font-bold text-slate-400">{label}</p><p className="mt-1 text-base font-black text-slate-800">{value}</p></section>;
}

function MetricCard({ icon, tone, label, value, change }: { icon: React.ReactNode; tone: "blue" | "green" | "orange" | "purple"; label: string; value: string; change?: string }) {
  const tones = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-700",
    orange: "bg-orange-100 text-orange-500",
    purple: "bg-violet-100 text-violet-600",
  };
  return (
    <section className="flex min-h-[86px] items-center gap-3 rounded-xl border border-slate-100 bg-white px-3 py-3 shadow-[0_5px_18px_rgba(31,55,75,.07)]">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg [&>svg]:h-6 [&>svg]:w-6 ${tones[tone]}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-bold text-slate-500">{label}</p>
        <div className="mt-1 flex items-baseline gap-3"><p className="text-2xl font-black text-slate-800">{value}</p>{change && <span className="text-xs font-bold text-green-600">{change}</span>}</div>
      </div>
    </section>
  );
}

function DispenserCard({ title, tone, opening, closing, litres, sales, price }: { title: string; tone: "green" | "blue"; opening?: number; closing?: number; litres: number; sales: number; price: number }) {
  const head = tone === "green" ? "bg-[#12a268]" : "bg-[#2f7fe6]";
  return (
    <div className="overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
      <p className={`px-3 py-2 text-center text-xs font-bold text-white ${head}`}>{title}</p>
      <div className="grid grid-cols-[68px_1fr] gap-3 p-3">
        <div className={`grid place-items-center rounded-lg ${tone === "green" ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"}`}><Fuel className="h-10 w-10" /></div>
        <div className="space-y-1 text-xs">
          <DetailLine label="Opening Reading" value={(opening || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })} />
          <DetailLine label="Closing Reading" value={(closing || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })} />
          <DetailLine label="Litres Sold" value={`${litres.toFixed(0)} L`} />
          <DetailLine label="Price / Litre" value={money(price)} />
          <DetailLine label="Total Sales" value={money(sales / 100)} />
        </div>
      </div>
    </div>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return <p className="flex justify-between gap-2"><span className="text-slate-500">{label}</span><b>{value}</b></p>;
}

function BalanceLine({ label, value }: { label: string; value: string }) {
  return <p className="flex justify-between border-b border-slate-50 pb-2"><span className="text-slate-500">{label}</span><b>{value}</b></p>;
}

function CollectionCard({ label, value, color }: { label: string; value: string; color: "green" | "orange" | "violet" }) {
  const tones = { green: "text-green-600", orange: "text-orange-500", violet: "text-violet-600" };
  return <div className="rounded-lg bg-slate-50 p-3 text-center"><p className={`text-xs font-bold ${tones[color]}`}>{label}</p><p className="mt-2 text-lg font-black text-slate-800">{value}</p></div>;
}

function QuickAction({ href, label, icon }: { href: string; label: string; icon: React.ReactNode }) {
  return (
    <Link href={href} className="grid min-h-[92px] place-items-center rounded-xl border border-slate-100 bg-slate-50 p-2 text-center text-xs font-bold text-slate-700 hover:border-green-600 hover:bg-green-50 [&>span>svg]:h-7 [&>span>svg]:w-7 [&>span>svg]:text-blue-600">
      <span className="mb-1 grid place-items-center">{icon}</span>{label}
    </Link>
  );
}

function ActivityLine({ color, title, detail }: { color: "green" | "blue"; title: string; detail: string }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${color === "green" ? "bg-green-500" : "bg-blue-500"}`} />
      <p className="text-xs"><b className="text-slate-700">{title}</b><span className="ml-2 text-slate-500">{detail}</span></p>
    </div>
  );
}
