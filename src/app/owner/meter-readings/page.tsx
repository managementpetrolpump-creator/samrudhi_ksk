import { requireRole } from "@/server/auth";
import DashboardShell from "@/components/layout/DashboardShell";
import connectDB from "@/server/db/mongodb";
import DailyRecord, { type IDailyRecord, type IDispenserReading } from "@/server/models/DailyRecord";
import PumpSettings from "@/server/models/PumpSettings";

export const dynamic = "force-dynamic";

type FuelType = "MS" | "HSD";

function readingFor(
  record: Pick<IDailyRecord, "readings" | "dispenserReadings"> | null,
  dispenserNumber: 1 | 2,
  fuelType: FuelType,
) {
  const reading = record?.dispenserReadings?.find(item =>
    item.dispenserNumber === dispenserNumber && item.fuelType === fuelType,
  );
  if (reading) return reading;
  if (dispenserNumber === 1 && record?.readings?.[fuelType]) {
    return {
      dispenserNumber: 1,
      fuelType,
      ...record.readings[fuelType],
    } satisfies IDispenserReading;
  }
  return null;
}

export default async function MeterReadingsPage() {
  const user = await requireRole("owner");
  await connectDB();
  const [records, settings] = await Promise.all([
    DailyRecord.find().sort({ dateKey: -1 }).limit(30).lean(),
    PumpSettings.findOne({ key: "main" }).lean(),
  ]);
  const latest = records[0] ?? null;
  const cards = [
    { label: "Dispenser 1 · Petrol (MS)", fuel: "MS" as const, dispenser: 1 as const, tone: "text-blue-600" },
    { label: "Dispenser 1 · Diesel (HSD)", fuel: "HSD" as const, dispenser: 1 as const, tone: "text-orange-500" },
    { label: "Dispenser 2 · Petrol (MS)", fuel: "MS" as const, dispenser: 2 as const, tone: "text-blue-600" },
    { label: "Dispenser 2 · Diesel (HSD)", fuel: "HSD" as const, dispenser: 2 as const, tone: "text-orange-500" },
  ];

  return (
    <DashboardShell role="owner" name={user.name}>
      <div>
        <h1 className="page-title text-2xl font-bold">Meter Readings</h1>
        <p className="mt-1 text-sm text-slate-500">Separate Petrol and Diesel readings for both dispensers.</p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(card => {
          const reading = readingFor(latest, card.dispenser, card.fuel);
          const initial = card.dispenser === 1
            ? card.fuel === "MS" ? settings?.initialMSReading ?? 0 : settings?.initialHSDReading ?? 0
            : 0;
          const closing = reading?.closing ?? initial;
          return (
            <section key={`${card.dispenser}-${card.fuel}`} className="app-card p-5">
              <p className="text-sm font-semibold text-slate-500">{card.label}</p>
              <p className={`mt-3 text-3xl font-black ${card.tone}`}>{closing.toLocaleString("en-IN", { maximumFractionDigits: 3 })}</p>
              <p className="mt-1 text-xs text-slate-400">Latest closing reading</p>
            </section>
          );
        })}
      </div>

      <section className="app-card mt-5 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-slate-800">Reading History</h2>
          <p className="mt-1 text-xs text-slate-400">Latest 30 daily records</p>
        </div>
        <div className="table-shell border-0 rounded-none">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>D1 Petrol opening</th>
                <th>D1 Petrol closing</th>
                <th>D1 Diesel opening</th>
                <th>D1 Diesel closing</th>
                <th>D2 Petrol opening</th>
                <th>D2 Petrol closing</th>
                <th>D2 Diesel opening</th>
                <th>D2 Diesel closing</th>
              </tr>
            </thead>
            <tbody>
              {records.map(record => {
                const d1MS = readingFor(record, 1, "MS");
                const d1HSD = readingFor(record, 1, "HSD");
                const d2MS = readingFor(record, 2, "MS");
                const d2HSD = readingFor(record, 2, "HSD");
                return (
                  <tr key={record._id.toString()}>
                    <td className="font-bold">{record.dateKey}</td>
                    <td>{d1MS?.opening.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                    <td>{d1MS?.closing.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                    <td>{d1HSD?.opening.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                    <td>{d1HSD?.closing.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                    <td>{d2MS?.opening.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                    <td>{d2MS?.closing.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                    <td>{d2HSD?.opening.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                    <td>{d2HSD?.closing.toLocaleString("en-IN", { maximumFractionDigits: 3 }) ?? "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {records.length === 0 && <p className="p-6 text-sm text-slate-400">No meter readings recorded.</p>}
      </section>
    </DashboardShell>
  );
}
