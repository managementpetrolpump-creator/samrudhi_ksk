import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import { getSession } from "@/server/auth";
import Employee from "@/server/models/Employee";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  contactNumber: z.string().trim().min(5).max(20),
  role: z.string().trim().min(1).max(100),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["active", "inactive"]),
});

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  await connectDB();
  const employees = await Employee.find().sort({ createdAt: -1 }).lean();
  return NextResponse.json({ employees });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ message: "Enter valid employee details." }, { status: 400 });
  await connectDB();
  const employee = await Employee.create({ ...parsed.data, joiningDate: new Date(parsed.data.joiningDate) });
  return NextResponse.json({ success: true, employee }, { status: 201 });
}
