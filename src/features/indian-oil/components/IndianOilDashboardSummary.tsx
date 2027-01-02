import Link from "next/link";
import { money } from "@/lib/format";
import type { IndianOilSummary } from "@/features/indian-oil/schemas/transaction";
import connectDB from "@/server/db/mongodb";
import { getIndianOilSummary } from "@/server/services/indian-oil";

export default async function IndianOilDashboardSummary({ href }: { href: string }) {
  await connectDB();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const summary: IndianOilSummary = await getIndianOilSummary(today, today.slice(0, 7));
  const cards = [
    { label: "Today's Indian Oil Payment", value: summary.todayPaymentPaise },
    { label: "This Month's Indian Oil Payments", value: summary.monthPaymentPaise },
    { label: "Total Payments Made to Indian Oil", value: summary.totalPaymentPaise },
  ];

  return (
    <section className="mt-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-bold text-slate-800">Indian Oil Account Summary</h2>
        <Link href={href} className="text-xs font-bold text-[#003b71] hover:text-[#f36f21] hover:underline">Open fuel sales &amp; Indian Oil</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(card => (
          <Link key={card.label} href={href} className="app-card p-4 transition hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-xs font-bold text-slate-500">{card.label}</p>
            <p className="mt-2 text-xl font-black text-slate-800">{money(card.value / 100)}</p>
          </Link>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">Commission credits are kept separate from supplier payment totals.</p>
    </section>
  );
}
