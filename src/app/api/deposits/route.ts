import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import BankDeposit from "@/server/models/BankDeposit";
import { depositSchema } from "@/features/deposits/schemas/deposit";
import { AppError } from "@/server/errors";
import { createDeposit } from "@/server/services/deposits";

export async function GET(request: NextRequest) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  await connectDB();
  const dateKey = request.nextUrl.searchParams.get("date");
  const deposits = await BankDeposit.find(dateKey ? { dateKey } : {}).sort({ depositDate: -1 }).limit(200).lean();
  return NextResponse.json({ deposits });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireRole("supervisor");
  if (access.response) return access.response;
  try {
    const body: unknown = await request.json();
    const parsed = depositSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ message: "Invalid deposit details." }, { status: 400 });
    const result = await createDeposit(parsed.data, access.user.id);
    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Deposit creation failed:", error);
    return NextResponse.json({ message: "Unable to save deposit." }, { status: 500 });
  }
}
