import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiRequireStaff } from "@/server/permissions";
import { AppError } from "@/server/errors";
import { givePartyAdvance } from "@/server/services/expenses";

const advanceSchema = z.object({
  partyId: z.string().min(1),
  amount: z.number().positive(),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  method: z.enum(["cash", "upi", "bank", "other"]),
  referenceNumber: z.string().max(100).optional(),
  remarks: z.string().max(500).optional(),
});

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = advanceSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Invalid advance details." }, { status: 400 });
    const idempotencyKey = request.headers.get("Idempotency-Key") || undefined;
    const result = await givePartyAdvance({ ...parsed.data, idempotencyKey }, access.user!.id);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Party advance failed:", error);
    return NextResponse.json({ message: "Unable to save party advance." }, { status: 500 });
  }
}
