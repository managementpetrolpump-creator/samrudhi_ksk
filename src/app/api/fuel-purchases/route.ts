import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { fuelPurchaseSchema } from "@/features/fuel/schemas/inventory";
import { AppError } from "@/server/errors";
import FuelPurchase from "@/server/models/FuelPurchase";
import PumpSettings from "@/server/models/PumpSettings";
import { apiRequireStaff } from "@/server/permissions";
import { recordFuelPurchase } from "@/server/services/fuel-inventory";

const idempotencyKeySchema = z.string().trim().min(1).max(100);

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const [purchases, settings] = await Promise.all([
    FuelPurchase.find().sort({ dateKey: -1, createdAt: -1 }).limit(50).lean(),
    PumpSettings.findOne({ key: "main" }).select("msStockLitres hsdStockLitres msBuyingPricePaise hsdBuyingPricePaise").lean(),
  ]);
  return NextResponse.json({
    purchases,
    stock: { MS: settings?.msStockLitres ?? 0, HSD: settings?.hsdStockLitres ?? 0 },
    buyingPrice: {
      MS: (settings?.msBuyingPricePaise ?? 0) / 100,
      HSD: (settings?.hsdBuyingPricePaise ?? 0) / 100,
    },
  });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = fuelPurchaseSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Enter valid bulk fuel purchase details." }, { status: 400 });
    const key = idempotencyKeySchema.safeParse(request.headers.get("Idempotency-Key"));
    if (!key.success) return NextResponse.json({ message: "A valid submission key is required." }, { status: 400 });
    const result = await recordFuelPurchase(parsed.data, access.user.id, key.data);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Fuel purchase creation failed:", error);
    return NextResponse.json({ message: "Unable to save fuel purchase." }, { status: 500 });
  }
}
