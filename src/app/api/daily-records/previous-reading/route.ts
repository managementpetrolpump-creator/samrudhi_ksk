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
    const reading = (dispenserNumber: 1 | 2, fuelType: "MS" | "HSD") =>
      previous.dispenserReadings?.find(item =>
        item.dispenserNumber === dispenserNumber && item.fuelType === fuelType,
      )?.closing ??
      (dispenserNumber === 1 ? previous.readings[fuelType].closing : 0);
    return NextResponse.json({
      previousDate: previous.dateKey,
      dispenser1: { MS: reading(1, "MS"), HSD: reading(1, "HSD") },
      dispenser2: { MS: reading(2, "MS"), HSD: reading(2, "HSD") },
      openingCounterCash: previous.closingCounterCashPaise / 100,
    });
  }
  const settings = await PumpSettings.findOne({ key: "main" });
  return NextResponse.json({
    previousDate: null,
    dispenser1: {
      MS: settings?.initialMSReading ?? 0,
      HSD: settings?.initialHSDReading ?? 0,
    },
    dispenser2: { MS: 0, HSD: 0 },
    openingCounterCash: (settings?.initialCounterCashPaise ?? 0) / 100,
  });
}
