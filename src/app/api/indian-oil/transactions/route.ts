import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dateKeySchema } from "@/lib/validation/date";
import connectDB from "@/server/db/mongodb";
import IndianOilTransaction from "@/server/models/IndianOilTransaction";
import { apiRequireStaff } from "@/server/permissions";
import { AppError } from "@/server/errors";
import {
  indianOilEntryTypeSchema,
  indianOilMonthKeySchema,
  indianOilTransactionSchema,
} from "@/features/indian-oil/schemas/transaction";
import { getIndianOilSummary, recordIndianOilTransaction } from "@/server/services/indian-oil";

const idempotencyKeySchema = z.string().trim().min(1).max(100);
const pageSize = 50;

function getTodayDateKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function getNextMonthKey(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
}

export async function GET(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;

  const params = request.nextUrl.searchParams;
  const rawDate = params.get("date");
  const rawMonth = params.get("month");
  const rawType = params.get("type");
  const rawPage = params.get("page") ?? "1";
  const date = rawDate ? dateKeySchema.safeParse(rawDate) : null;
  const month = rawMonth ? indianOilMonthKeySchema.safeParse(rawMonth) : null;
  const type = rawType ? indianOilEntryTypeSchema.or(z.literal("all")).safeParse(rawType) : null;
  const page = z.coerce.number().int().min(1).safeParse(rawPage);

  if (rawDate && !date?.success) return NextResponse.json({ message: "Invalid payment date filter." }, { status: 400 });
  if (rawMonth && !month?.success) return NextResponse.json({ message: "Invalid month filter." }, { status: 400 });
  if (rawDate && rawMonth) return NextResponse.json({ message: "Choose either a date or a month filter." }, { status: 400 });
  if (rawType && !type?.success) return NextResponse.json({ message: "Invalid entry type filter." }, { status: 400 });
  if (!page.success) return NextResponse.json({ message: "Invalid history page." }, { status: 400 });

  await connectDB();
  const today = getTodayDateKey();
  const summaryMonth = month?.success
    ? month.data
    : date?.success
      ? date.data.slice(0, 7)
      : today.slice(0, 7);
  const filter: Record<string, unknown> = {};
  if (date?.success) {
    filter.dateKey = date.data;
  } else if (month?.success) {
    filter.dateKey = { $gte: `${month.data}-01`, $lt: `${getNextMonthKey(month.data)}-01` };
  }
  if (type?.success && type.data !== "all") filter.entryType = type.data;

  const [transactions, total, summary] = await Promise.all([
    IndianOilTransaction.find(filter)
      .sort({ dateKey: -1, createdAt: -1 })
      .skip((page.data - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    IndianOilTransaction.countDocuments(filter),
    getIndianOilSummary(today, summaryMonth),
  ]);

  return NextResponse.json({
    transactions,
    total,
    page: page.data,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    summary,
    summaryMonth,
  });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = indianOilTransactionSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Enter valid Indian Oil entry details." }, { status: 400 });
    const rawKey = request.headers.get("Idempotency-Key");
    const key = idempotencyKeySchema.safeParse(rawKey);
    if (!key.success) return NextResponse.json({ message: "A valid submission key is required." }, { status: 400 });
    const result = await recordIndianOilTransaction(parsed.data, access.user.id, key.data);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Indian Oil entry creation failed:", error);
    return NextResponse.json({ message: "Unable to save Indian Oil entry." }, { status: 500 });
  }
}
