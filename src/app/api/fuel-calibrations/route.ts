import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { fuelTankCalibrationSchema } from "@/features/fuel/schemas/inventory";
import { AppError } from "@/server/errors";
import { IOCL_20KL_TANK_CHART } from "@/lib/calculations";
import FuelTankCalibration from "@/server/models/FuelTankCalibration";
import { apiRequireStaff } from "@/server/permissions";
import { saveFuelTankCalibration } from "@/server/services/fuel-inventory";

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const savedCalibrations = await FuelTankCalibration.find().select("fuelType points updatedAt").lean();
  const savedByFuelType = new Map(savedCalibrations.map(calibration => [calibration.fuelType, calibration]));
  const calibrations = (["MS", "HSD"] as const).map(fuelType => {
    const saved = savedByFuelType.get(fuelType);
    return saved
      ? { ...saved, source: "custom" as const }
      : { fuelType, points: IOCL_20KL_TANK_CHART, source: "iocl-20kl-default" as const };
  });
  return NextResponse.json({ calibrations });
}

export async function PUT(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = fuelTankCalibrationSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({
        message: "Enter an ordered tank dip chart with empty, intermediate, and full-tank points.",
        errors: parsed.error.flatten(),
      }, { status: 400 });
    }
    const calibration = await saveFuelTankCalibration(parsed.data, access.user.id);
    return NextResponse.json({ success: true, calibration });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Fuel tank calibration save failed:", error);
    return NextResponse.json({ message: "Unable to save fuel tank calibration." }, { status: 500 });
  }
}
