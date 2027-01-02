import Link from "next/link";
import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import { money } from "@/lib/format";
import IndianOilAccounts from "@/features/indian-oil/components/IndianOilAccounts";
import PumpAccountSection from "@/features/pump-account/components/PumpAccountSection";

export const dynamic = "force-dynamic";

type DailyTotals = {
  totalFuelSalesPaise: number;
  cashCollectionPaise: number;
  onlineCollectionPaise: number;
};

export default async function SupervisorCashbook() {
  const user = await requireRole("supervisor");
  await connectDB();
  const [records, [totals], [deposits]] = await Promise.all([
    DailyRecord.find()
      .sort({ dateKey: -1 })
      .limit(100)
      .select("dateKey readings totalFuelSalesPaise cashCollectionPaise onlineCollectionPaise closingCounterCashPaise")
      .lean(),
    DailyRecord.aggregate<DailyTotals>([{
      $group: {
        _id: null,
        totalFuelSalesPaise: { $sum: "$totalFuelSalesPaise" },
        cashCollectionPaise: { $sum: "$cashCollectionPaise" },
        onlineCollectionPaise: { $sum: "$onlineCollectionPaise" },
      },
    }]),
    BankDeposit.aggregate<{ depositsPaise: number }>([
      { $group: { _id: null, depositsPaise: { $sum: "$amountPaise" } } },
    ]),
  ]);
  return (
    <DashboardShell role="supervisor" name={user.name}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title text-2xl font-bold">Fuel Sales &amp; Indian Oil Accounts</h1>
          <p className="mt-1 text-sm text-slate-500">View daily retail fuel sales and the Indian Oil supplier ledger together. Their totals remain separate.</p>
        </div>
        <nav aria-label="Page sections" className="flex gap-2 text-sm font-semibold">
          <a href="#fuel-sales" className="rounded-lg border bg-white px-3 py-2 text-slate-700 hover:bg-slate-50">Fuel sales</a>
          <a href="#pump-account" className="rounded-lg border bg-white px-3 py-2 text-slate-700 hover:bg-slate-50">Pump account balance</a>
          <a href="#indian-oil-account" className="rounded-lg border bg-white px-3 py-2 text-slate-700 hover:bg-slate-50">Indian Oil account</a>
        </nav>
      </div>

      <section id="fuel-sales" className="mt-6 scroll-mt-24 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Fuel Sales</h2>
          <p className="mt-1 text-xs text-slate-500">Summary covers all daily records; the table shows the latest 100 daily closes.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Summary label="Fuel sales · all records" value={money((totals?.totalFuelSalesPaise ?? 0) / 100)} />
          <Summary label="Cash collected · all records" value={money((totals?.cashCollectionPaise ?? 0) / 100)} />
          <Summary label="Online collected · all records" value={money((totals?.onlineCollectionPaise ?? 0) / 100)} />
          <Summary label="Bank deposits · all records" value={money((deposits?.depositsPaise ?? 0) / 100)} />
        </div>

        <div className="table-shell">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Petrol sold</th>
                <th>Diesel sold</th>
                <th>Fuel sales</th>
                <th>Cash</th>
                <th>Online</th>
                <th>Counter closing</th>
              </tr>
            </thead>
            <tbody>
              {records.map(record => (
                <tr key={record._id.toString()}>
                  <td>{record.dateKey}</td>
                  <td>{record.readings.MS.litresSold.toLocaleString("en-IN", { maximumFractionDigits: 3 })} L</td>
                  <td>{record.readings.HSD.litresSold.toLocaleString("en-IN", { maximumFractionDigits: 3 })} L</td>
                  <td>{money(record.totalFuelSalesPaise / 100)}</td>
                  <td>{money(record.cashCollectionPaise / 100)}</td>
                  <td>{money(record.onlineCollectionPaise / 100)}</td>
                  <td>{money(record.closingCounterCashPaise / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {records.length === 0 && <p className="p-6 text-sm text-slate-500">No fuel sales recorded yet.</p>}
        </div>
        <Link href="/supervisor/daily-entry" className="inline-block text-sm font-semibold text-[#006b3c] hover:underline">Open daily fuel entry</Link>
      </section>

      <PumpAccountSection />
      <IndianOilAccounts />
    </DashboardShell>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <section className="app-card p-5">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-bold">{value}</p>
    </section>
  );
}
