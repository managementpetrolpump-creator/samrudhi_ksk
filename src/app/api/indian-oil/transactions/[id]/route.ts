import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiRequireStaff } from "@/server/permissions";
import { AppError } from "@/server/errors";
import {
  indianOilTransactionEditSchema,
} from "@/features/indian-oil/schemas/transaction";
import { reverseIndianOilTransaction, updateIndianOilTransaction } from "@/server/services/indian-oil";

const reversalSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = indianOilTransactionEditSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Enter valid updated details and an edit reason." }, { status: 400 });
    const { id } = await params;
    return NextResponse.json(await updateIndianOilTransaction(id, parsed.data, access.user.id));
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Indian Oil entry update failed:", error);
    return NextResponse.json({ message: "Unable to update Indian Oil entry." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = reversalSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: "Enter a reason for reversing this entry." }, { status: 400 });
    }
    const { id } = await params;
    return NextResponse.json(await reverseIndianOilTransaction(id, parsed.data.reason, access.user.id));
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Indian Oil entry reversal failed:", error);
    return NextResponse.json({ message: "Unable to reverse Indian Oil entry." }, { status: 500 });
  }
}
