import Link from "next/link";
import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import DailyRecord from "@/server/models/DailyRecord";
import BankDeposit from "@/server/models/BankDeposit";
import { money } from "@/lib/format";
import { ChevronDown, Fuel } from "lucide-react";
import IndianOilAccounts from "@/features/indian-oil/components/IndianOilAccounts";
import PumpAccountSection from "@/features/pump-account/components/PumpAccountSection";

export const dynamic = "force-dynamic";

type DailyTotals = {
  totalFuelSalesPaise: number;
  cashCollectionPaise: number;
  onlineCollectionPaise: number;
};

export default async function CashbookPage() {
  const user = await requireRole("owner");
  await connectDB();
  const [records, [totals], [cashDeposits]] = await Promise.all([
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
    BankDeposit.aggregate<{ cashDepositsPaise: number }>([
      { $match: { source: "cash" } },
      { $group: { _id: null, cashDepositsPaise: { $sum: "$amountPaise" } } },
    ]),
  ]);
  const latest = records[0];

  return (
    <DashboardShell role="owner" name={user.name}>
      <div className="mb-4">
        <div>
          <h1 className="page-title text-xl font-bold sm:text-2xl">Fuel Sales &amp; Indian Oil Accounts</h1>
          <p className="mt-1 text-sm text-slate-500">Sales, pump funds, and Indian Oil records in one place. Each balance stays separate.</p>
        </div>
        <p className="mt-2 text-xs text-slate-500">Choose a section below to open it. Only one section stays expanded at a time.</p>
      </div>

      <details id="fuel-sales" name="cashbook-sections" open className="app-card group overflow-hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff2e8] text-[#f36f21]"><Fuel className="h-5 w-5" /></span>
            <span className="min-w-0">
              <span className="block font-bold text-slate-800">Fuel sales</span>
              <span className="block text-xs text-slate-500">All-time totals and the latest daily closes</span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-slate-500">
            {records.length} recent {records.length === 1 ? "close" : "closes"}
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </span>
        </summary>
        <div className="space-y-4 border-t border-slate-100 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Summary label="Fuel sales · all records" value={money((totals?.totalFuelSalesPaise ?? 0) / 100)} color="bg-[#fff2e8] text-[#c54f11]" />
            <Summary label="Cash collected · all records" value={money((totals?.cashCollectionPaise ?? 0) / 100)} color="bg-blue-100 text-blue-700" />
            <Summary label="Online collected · all records" value={money((totals?.onlineCollectionPaise ?? 0) / 100)} color="bg-[#eaf2f8] text-[#003b71]" />
            <Summary label="Cash deposited · all records" value={money((cashDeposits?.cashDepositsPaise ?? 0) / 100)} color="bg-orange-100 text-orange-700" />
            <Summary label="Counter balance · latest close" value={money((latest?.closingCounterCashPaise ?? 0) / 100)} color="bg-slate-100 text-slate-700" />
          </div>

          {records.length > 0 ? (
            <div className="table-shell max-h-[28rem] overflow-y-auto">
              <table>
                <thead className="sticky top-0 z-10">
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
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
              <p className="font-semibold text-slate-700">No fuel sales recorded yet</p>
              <p className="mt-1 text-sm text-slate-500">Save a daily close to see sales and collections here.</p>
            </div>
          )}
          <Link href="/owner/daily-records" className="inline-block text-sm font-semibold text-[#003b71] hover:text-[#f36f21] hover:underline">Open daily fuel records</Link>
        </div>
      </details>

      <PumpAccountSection />
      <IndianOilAccounts />
    </DashboardShell>
  );
}

function Summary({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <span className={`inline-flex rounded-md px-2 py-1 text-[10px] font-bold ${color}`}>{label}</span>
      <p className="mt-2 text-base font-bold text-slate-900">{value}</p>
    </div>
  );
}
