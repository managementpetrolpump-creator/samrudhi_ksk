import { NextRequest, NextResponse } from "next/server";
import { fuelInventoryOpeningSchema } from "@/features/reports/schemas/inventory-opening";
import connectDB from "@/server/db/mongodb";
import { AppError } from "@/server/errors";
import FuelInventoryOpening from "@/server/models/FuelInventoryOpening";
import { apiRequireStaff } from "@/server/permissions";
import { setFuelInventoryOpening } from "@/server/services/fuel-inventory-opening";

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const openingInventory = await FuelInventoryOpening.findOne({ key: "main" }).lean();
  return NextResponse.json({ openingInventory });
}

export async function PUT(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = fuelInventoryOpeningSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: "Enter a valid date, opening stock quantity, value, and note for both fuels." }, { status: 400 });
    }
    const result = await setFuelInventoryOpening(parsed.data, access.user.id);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Opening fuel inventory save failed:", error);
    return NextResponse.json({ message: "Unable to save opening fuel inventory." }, { status: 500 });
  }
}
