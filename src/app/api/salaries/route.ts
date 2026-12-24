import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import SalaryRecord from "@/server/models/SalaryRecord";

const schema = z.object({
  employeeName: z.string().trim().min(1).max(100),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  salaryAmount: z.number().nonnegative(),
  paidAmount: z.number().nonnegative(),
  paymentMethod: z.enum(["cash", "online"]),
  paymentDate: z.string(),
  remarks: z.string().max(500).optional(),
});

export async function GET() {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  await connectDB();
  const records = await SalaryRecord.find().sort({ month: -1, createdAt: -1 }).limit(300).lean();
  return NextResponse.json({ records });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ message: "Invalid salary details." }, { status: 400 });
  const d = parsed.data;
  if (d.paidAmount > d.salaryAmount) return NextResponse.json({ message: "Paid amount cannot exceed salary amount." }, { status: 400 });
  await connectDB();
  const record = await SalaryRecord.create({
    employeeName: d.employeeName, month: d.month,
    salaryAmountPaise: Math.round(d.salaryAmount * 100),
    paidAmountPaise: Math.round(d.paidAmount * 100),
    pendingAmountPaise: Math.round((d.salaryAmount - d.paidAmount) * 100),
    paymentMethod: d.paymentMethod, paymentDate: new Date(d.paymentDate),
    remarks: d.remarks ?? "", createdBy: access.user!.id,
  });
  return NextResponse.json({ success: true, record }, { status: 201 });
}
