import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getJwtSecret, usesSecureAuthCookie } from "@/lib/env";

export type Role = "owner" | "supervisor";
export interface SessionUser extends JWTPayload {
  id: string;
  name: string;
  username: string;
  role: Role;
}

function getKey() {
  return new TextEncoder().encode(getJwtSecret());
}

export async function createSession(user: SessionUser) {
  const token = await new SignJWT(user)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getKey());

  const store = await cookies();
  store.set("samrudhi_session", token, {
    httpOnly: true,
    secure: usesSecureAuthCookie(),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get("samrudhi_session")?.value;
  if (!token) return null;
  const key = getKey();
  try {
    const { payload } = await jwtVerify(token, key);
    if (typeof payload.id !== "string" || typeof payload.name !== "string" ||
        typeof payload.username !== "string" ||
        (payload.role !== "owner" && payload.role !== "supervisor")) return null;
    return { id: payload.id, name: payload.name, username: payload.username, role: payload.role };
  } catch { return null; }
}

export async function requireRole(role: Role) {
  const user = await getSession();
  if (!user || user.role !== role) redirect(`/${role}/login`);
  return user;
}
