import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import Attendance from "@/server/models/Attendance";
import User from "@/server/models/User";
import { attendanceEmployeeExists } from "@/server/services/attendance";

const schema = z.object({
  employeeId: z.string().min(1),
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["present", "absent"]),
});

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const records = await Attendance.find().sort({ dateKey: -1, createdAt: -1 }).lean();
  return NextResponse.json({
    records: records.map(record => ({
      _id: record._id.toString(),
      employeeId: record.employeeId.toString(),
      dateKey: record.dateKey,
      status: record.status,
    })),
  });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ message: "Invalid attendance details." }, { status: 400 });
  if (!mongoose.Types.ObjectId.isValid(parsed.data.employeeId)) {
    return NextResponse.json({ message: "Invalid employee." }, { status: 400 });
  }
  await connectDB();
  const employeeId = new mongoose.Types.ObjectId(parsed.data.employeeId);
  if (!(await attendanceEmployeeExists(employeeId))) {
    return NextResponse.json({ message: "Employee not found." }, { status: 404 });
  }
  let creatorId: mongoose.Types.ObjectId;
  if (mongoose.Types.ObjectId.isValid(access.user!.id)) {
    creatorId = new mongoose.Types.ObjectId(access.user!.id);
  } else {
    const fallback = await User.findOne({ role: "supervisor", isActive: true }).sort({ createdAt: 1 }).select("_id");
    if (!fallback) return NextResponse.json({ message: "No active staff account is available." }, { status: 403 });
    creatorId = fallback._id;
  }
  const record = await Attendance.findOneAndUpdate(
    { employeeId, dateKey: parsed.data.dateKey },
    {
      employeeId,
      dateKey: parsed.data.dateKey,
      status: parsed.data.status,
      createdBy: creatorId,
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  return NextResponse.json({ success: true, record });
}
