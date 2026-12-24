import { NextResponse } from "next/server";
import { getSession, Role } from "@/server/auth";

export async function apiRequireRole(role: Role) {
  const user = await getSession();
  if (!user || user.role !== role) {
    return { user: null, response: NextResponse.json({ message: "Forbidden" }, { status: 403 }) };
  }
  return { user, response: null };
}

export async function apiRequireStaff() {
  const user = await getSession();
  if (!user || (user.role !== "owner" && user.role !== "supervisor")) {
    return { user: null, response: NextResponse.json({ message: "Forbidden" }, { status: 403 }) };
  }
  return { user, response: null };
}
