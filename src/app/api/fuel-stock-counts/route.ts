import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { fuelStockCountSchema } from "@/features/fuel/schemas/inventory";
import { AppError } from "@/server/errors";
import FuelStockCount from "@/server/models/FuelStockCount";
import { apiRequireStaff } from "@/server/permissions";
import { recordFuelStockCount } from "@/server/services/fuel-inventory";

const idempotencyKeySchema = z.string().trim().min(1).max(100);

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const stockCounts = await FuelStockCount.find().sort({ dateKey: -1, createdAt: -1 }).limit(20).lean();
  return NextResponse.json({ stockCounts });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = fuelStockCountSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Enter a valid physical fuel count and reason." }, { status: 400 });
    const key = idempotencyKeySchema.safeParse(request.headers.get("Idempotency-Key"));
    if (!key.success) return NextResponse.json({ message: "A valid submission key is required." }, { status: 400 });
    const result = await recordFuelStockCount(parsed.data, access.user.id, key.data);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Fuel stock count failed:", error);
    return NextResponse.json({ message: "Unable to save physical fuel count." }, { status: 500 });
  }
}
