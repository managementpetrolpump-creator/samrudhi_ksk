import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiRequireStaff } from "@/server/permissions";
import { AppError } from "@/server/errors";
import { updateExpense, deleteExpense } from "@/server/services/expenses";

const schema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.enum(["food_tea", "lunch", "staff_advance", "transport", "maintenance", "electricity", "miscellaneous", "advance", "party_outstanding", "party_credit_purchase"]),
  amount: z.number().positive(),
  description: z.string().max(500).optional(),
  partyName: z.string().trim().max(100).optional(),
  partyContact: z.string().trim().max(30).optional(),
  paymentMethod: z.enum(["cash", "upi", "bank"]).optional(),
  employeeName: z.string().trim().max(100).optional(),
  referenceNumber: z.string().trim().max(100).optional(),
  applyAdvance: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const { id } = await params;
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Invalid expense details." }, { status: 400 });
    return NextResponse.json(await updateExpense(id, parsed.data, access.user!.id));
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Expense update failed:", error);
    return NextResponse.json({ message: "Unable to update expense." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({})) as { reason?: string };
    return NextResponse.json(await deleteExpense(id, access.user!.id, body.reason || "Expense deleted"));
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Expense deletion failed:", error);
    return NextResponse.json({ message: "Unable to delete expense." }, { status: 500 });
  }
}
