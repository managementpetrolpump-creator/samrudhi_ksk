import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { pumpAccountMoneyInSchema, pumpAccountOpeningBalanceSchema } from "@/features/pump-account/schemas/entry";
import { AppError } from "@/server/errors";
import { apiRequireStaff } from "@/server/permissions";
import {
  getPumpAccountSnapshot,
  recordPumpAccountMoneyIn,
  setPumpAccountOpeningBalance,
} from "@/server/services/pump-account";

const idempotencyKeySchema = z.string().trim().min(1).max(100);

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  return NextResponse.json(await getPumpAccountSnapshot());
}

export async function PUT(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = pumpAccountOpeningBalanceSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: "Enter a valid opening balance, date, and note." }, { status: 400 });
    }
    const result = await setPumpAccountOpeningBalance(parsed.data, access.user.id);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Pump account opening balance failed:", error);
    return NextResponse.json({ message: "Unable to save pump account opening balance." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = pumpAccountMoneyInSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: "Enter a valid money-in amount, date, and note." }, { status: 400 });
    }
    const key = idempotencyKeySchema.safeParse(request.headers.get("Idempotency-Key"));
    if (!key.success) return NextResponse.json({ message: "A valid submission key is required." }, { status: 400 });
    const result = await recordPumpAccountMoneyIn(parsed.data, access.user.id, key.data);
    return NextResponse.json({ success: true, ...result }, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Pump account money-in failed:", error);
    return NextResponse.json({ message: "Unable to save pump account money-in entry." }, { status: 500 });
  }
}
