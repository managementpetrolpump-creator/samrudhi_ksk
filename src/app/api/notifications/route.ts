import { NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import AuditLog, { AUDIT_ACTIVITY_FILTER } from "@/server/models/AuditLog";

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const logs = await AuditLog.find(AUDIT_ACTIVITY_FILTER)
    .sort({ createdAt: -1 })
    .limit(10)
    .select("action recordType reason createdAt")
    .lean();
  return NextResponse.json({
    notifications: logs.map(log => ({
      id: log._id.toString(),
      action: log.action,
      recordType: log.recordType,
      reason: log.reason || "",
      createdAt: log.createdAt?.toISOString() ?? null,
    })),
  });
}
