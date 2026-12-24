import { NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import connectDB from "@/server/db/mongodb";
import DailyRecord from "@/server/models/DailyRecord";
import PumpSettings from "@/server/models/PumpSettings";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  await connectDB();
  const previous = await DailyRecord.findOne().sort({ dateKey: -1 });
  if (previous) {
    return NextResponse.json({
      previousDate: previous.dateKey,
      MS: previous.readings.MS.closing,
      HSD: previous.readings.HSD.closing,
      openingCounterCash: previous.closingCounterCashPaise / 100,
    });
  }
  const settings = await PumpSettings.findOne({ key: "main" });
  return NextResponse.json({
    previousDate: null,
    MS: settings?.initialMSReading ?? 0,
    HSD: settings?.initialHSDReading ?? 0,
    openingCounterCash: (settings?.initialCounterCashPaise ?? 0) / 100,
  });
}
