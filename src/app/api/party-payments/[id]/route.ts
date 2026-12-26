import { NextRequest, NextResponse } from "next/server";
import { apiRequireStaff } from "@/server/permissions";
import { AppError } from "@/server/errors";
import { reversePartyPayment } from "@/server/services/expenses";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({})) as { reason?: string };
    return NextResponse.json(await reversePartyPayment(id, access.user!.id, body.reason || "Payment reversed"));
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Payment reversal failed:", error);
    return NextResponse.json({ message: "Unable to reverse payment." }, { status: 500 });
  }
}
