import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import PumpSettings from "@/server/models/PumpSettings";

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const settings = await PumpSettings.findOne({ key: "main" });
  return NextResponse.json({
    businessName: settings?.businessName || "Samrudhi KSK",
    businessAddress: settings?.businessAddress || "",
    timezone: settings?.timezone || "Asia/Kolkata",
  });
}

export async function PUT(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  const parsed = z.object({
    businessName: z.string().trim().min(1).max(100),
    businessAddress: z.string().trim().max(300),
    timezone: z.string().trim().min(1).max(100),
  }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ message: "Enter valid business settings." }, { status: 400 });
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: parsed.data.timezone }).format(new Date());
  } catch {
    return NextResponse.json({ message: "Enter a valid IANA time zone, such as Asia/Kolkata." }, { status: 400 });
  }
  await connectDB();
  await PumpSettings.findOneAndUpdate(
    { key: "main" },
    parsed.data,
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  );
  return NextResponse.json({ success: true });
}
