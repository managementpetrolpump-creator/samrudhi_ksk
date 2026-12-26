import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import { AppError } from "@/server/errors";
import Party from "@/server/models/Party";
import DailyExpense from "@/server/models/DailyExpense";
import PartyPayment from "@/server/models/PartyPayment";
import PartyAdvance from "@/server/models/PartyAdvance";
import PartyTransaction from "@/server/models/PartyTransaction";
import { createExpense } from "@/server/services/expenses";

const expenseSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.enum(["food_tea", "lunch", "staff_advance", "transport", "maintenance", "electricity", "miscellaneous", "advance", "party_outstanding", "party_credit_purchase"]),
  amount: z.number().positive(),
  description: z.string().max(500).optional(),
  partyName: z.string().trim().max(100).optional(),
  partyContact: z.string().trim().max(30).optional(),
  openingBalance: z.number().nonnegative().optional(),
  paymentMethod: z.enum(["cash", "upi", "bank"]).optional(),
  employeeName: z.string().trim().max(100).optional(),
  referenceNumber: z.string().trim().max(100).optional(),
  applyAdvance: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  const category = request.nextUrl.searchParams.get("category");
  const paymentMethod = request.nextUrl.searchParams.get("paymentMethod");
  const employee = request.nextUrl.searchParams.get("employee");
  const party = request.nextUrl.searchParams.get("party");
  const status = request.nextUrl.searchParams.get("status");
  const expenseMatch: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (from || to) expenseMatch.dateKey = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  if (category) expenseMatch.category = category;
  if (paymentMethod) expenseMatch.paymentMethod = paymentMethod;
  if (employee) expenseMatch.employeeName = new RegExp(employee.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (party) expenseMatch.partyName = new RegExp(party.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (status === "open") expenseMatch.status = "open";
  if (status === "paid") expenseMatch.status = { $in: ["paid", "closed"] };
  const [parties, expenses, payments, advances, transactions] = await Promise.all([
    Party.find().sort({ status: 1, name: 1 }).lean(),
    DailyExpense.find(expenseMatch).sort({ dateKey: -1, createdAt: -1 }).lean(),
    PartyPayment.find({ reversedAt: { $exists: false } }).sort({ paymentDate: -1, createdAt: -1 }).lean(),
    PartyAdvance.find({ reversedAt: { $exists: false } }).sort({ paymentDate: -1, createdAt: -1 }).lean(),
    PartyTransaction.find({ reversedAt: { $exists: false } }).sort({ transactionDate: 1, createdAt: 1 }).lean(),
  ]);
  return NextResponse.json({ parties, expenses, payments, advances, transactions });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = expenseSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Invalid expense details." }, { status: 400 });
    const idempotencyKey = request.headers.get("Idempotency-Key") || undefined;
    const result = await createExpense({ ...parsed.data, idempotencyKey }, access.user!.id);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (error instanceof AppError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Expense creation failed:", error);
    return NextResponse.json({ message: "Unable to save expense." }, { status: 500 });
  }
}
