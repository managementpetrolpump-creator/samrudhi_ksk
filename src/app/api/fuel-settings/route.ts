import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import { getSession } from "@/server/auth";
import PumpSettings from "@/server/models/PumpSettings";

export async function GET() {
  await connectDB();
  const user = await getSession();
  if (!user) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  const settings = await PumpSettings.findOne({ key: "main" });
  return NextResponse.json({
    MS: settings?.msPricePaise ? settings.msPricePaise / 100 : 0,
    HSD: settings?.hsdPricePaise ? settings.hsdPricePaise / 100 : 0,
    MSBuyingPrice: settings?.msBuyingPricePaise ? settings.msBuyingPricePaise / 100 : 0,
    HSDBuyingPrice: settings?.hsdBuyingPricePaise ? settings.hsdBuyingPricePaise / 100 : 0,
    msStockLitres: settings?.msStockLitres ?? 0,
    hsdStockLitres: settings?.hsdStockLitres ?? 0,
    msDensity: settings?.msDensity ?? 743.3,
    hsdDensity: settings?.hsdDensity ?? 840.2,
  });
}

export async function PUT(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  const parsed = z.object({
    MS: z.number().positive(),
    HSD: z.number().positive(),
    MSBuyingPrice: z.number().nonnegative().optional(),
    HSDBuyingPrice: z.number().nonnegative().optional(),
  }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ message: "Enter valid buying and selling prices." }, { status: 400 });
  await connectDB();
  const updates = {
    msPricePaise: Math.round(parsed.data.MS * 100),
    hsdPricePaise: Math.round(parsed.data.HSD * 100),
    ...(parsed.data.MSBuyingPrice !== undefined && {
      msBuyingPricePaise: Math.round(parsed.data.MSBuyingPrice * 100),
    }),
    ...(parsed.data.HSDBuyingPrice !== undefined && {
      hsdBuyingPricePaise: Math.round(parsed.data.HSDBuyingPrice * 100),
    }),
  };
  const settings = await PumpSettings.findOneAndUpdate(
    { key: "main" },
    updates,
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  );
  return NextResponse.json({
    success: true,
    MS: settings.msPricePaise / 100,
    HSD: settings.hsdPricePaise / 100,
    MSBuyingPrice: (settings.msBuyingPricePaise ?? 0) / 100,
    HSDBuyingPrice: (settings.hsdBuyingPricePaise ?? 0) / 100,
  });
}
