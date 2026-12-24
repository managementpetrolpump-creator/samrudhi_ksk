import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import DailyRecord from "@/server/models/DailyRecord";
import { dailyEntrySchema } from "@/features/daily-records/schemas/entry";
import { AppError, isDuplicateKeyError } from "@/server/errors";
import { createDailyRecord } from "@/server/services/daily-records";

export async function GET(request: NextRequest) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  await connectDB();
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  const filter: Record<string, unknown> = {};
  if (from || to) filter.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  const records = await DailyRecord.find(filter).sort({ dateKey: -1 }).limit(100).lean();
  return NextResponse.json({ records });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireRole("supervisor");
  if (access.response) return access.response;
  try {
    const body: unknown = await request.json();
    const parsed = dailyEntrySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ message: "Invalid daily entry.", errors: parsed.error.flatten() }, { status: 400 });
    const record = await createDailyRecord(parsed.data, access.user.id);
    return NextResponse.json({ success: true, record }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    if (isDuplicateKeyError(error)) return NextResponse.json({ message: "A daily record already exists for this date." }, { status: 409 });
    console.error("Daily record error:", error);
    return NextResponse.json({ message: "Unable to save daily record." }, { status: 500 });
  }
}
