import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { usesSecureAuthCookie } from "@/lib/env";

export async function POST() {
  const store = await cookies();
  store.set("samrudhi_session", "", {
    httpOnly: true, secure: usesSecureAuthCookie(),
    sameSite: "lax", path: "/", maxAge: 0,
  });
  return NextResponse.json({ success: true });
}
