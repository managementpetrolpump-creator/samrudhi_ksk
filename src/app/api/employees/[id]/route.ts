import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import Employee from "@/server/models/Employee";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  contactNumber: z.string().trim().min(5).max(20),
  role: z.string().trim().min(1).max(100),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["active", "inactive"]),
});

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: "Invalid employee id." }, { status: 400 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ message: "Enter valid employee details." }, { status: 400 });
  await connectDB();
  const employee = await Employee.findByIdAndUpdate(
    id,
    { ...parsed.data, joiningDate: new Date(parsed.data.joiningDate) },
    { returnDocument: "after" },
  );
  if (!employee) return NextResponse.json({ message: "Employee not found." }, { status: 404 });
  return NextResponse.json({ success: true, employee });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: "Invalid employee id." }, { status: 400 });
  await connectDB();
  const employee = await Employee.findByIdAndDelete(id);
  if (!employee) return NextResponse.json({ message: "Employee not found." }, { status: 404 });
  return NextResponse.json({ success: true });
}
