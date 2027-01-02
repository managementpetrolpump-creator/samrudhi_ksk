import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import connectDB from "@/server/db/mongodb";
import User from "@/server/models/User";
import { createSession } from "@/server/auth";
import { clearLoginAttempts, consumeLoginAttempt } from "@/server/services/login-rate-limit";

function demoLoginEnabled() {
  return process.env.DEMO_LOGIN_ENABLED === "true";
}

function getDemoAccounts() {
  return {
    owner: {
      phone: process.env.DEMO_OWNER_PHONE || "8456881889",
      aliases: ["918456881889"],
      otp: process.env.DEMO_OWNER_OTP || "123456",
      name: "Owner",
    },
    supervisor: {
      phone: process.env.DEMO_SUPERVISOR_PHONE || "9999999999",
      aliases: ["9199999999", "91999999999"],
      otp: process.env.DEMO_SUPERVISOR_OTP || "654321",
      name: "Supervisor",
    },
  } as const;
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
}

const otpCredentialsSchema = z.object({
  step: z.literal("credentials"),
  phone: z.string().trim().regex(/^(\+?91)?[6-9]\d{9}$/),
  role: z.enum(["owner", "supervisor"]),
});

const otpVerificationSchema = z.object({
  step: z.literal("otp"),
  phone: z.string().trim().regex(/^(\+?91)?[6-9]\d{9}$/),
  otp: z.string().trim().regex(/^\d{6}$/),
  role: z.enum(["owner", "supervisor"]),
});

const phonePasswordSchema = z.object({
  phone: z.string().trim().regex(/^(\+?91)?[6-9]\d{9}$/),
  password: z.string().min(1).max(128),
  role: z.enum(["owner", "supervisor"]),
});

const legacySchema = z.object({
  username: z.string().trim().min(1).max(50),
  password: z.string().min(1).max(128),
  role: z.enum(["owner", "supervisor"]),
});

const loginSchema = z.union([otpCredentialsSchema, otpVerificationSchema, phonePasswordSchema, legacySchema]);

function getLoginPhone(role: "owner" | "supervisor") {
  const configuredPhone = role === "owner"
    ? process.env.OWNER_LOGIN_PHONE || process.env.DEMO_OWNER_PHONE || "8456881889"
    : process.env.SUPERVISOR_LOGIN_PHONE || process.env.DEMO_SUPERVISOR_PHONE || "9999999999";
  return normalizePhone(configuredPhone);
}

function getLoginUsername(role: "owner" | "supervisor", phone: string) {
  const configuredUsername = role === "owner"
    ? process.env.OWNER_USERNAME
    : process.env.SUPERVISOR_USERNAME;
  return (configuredUsername || phone).trim().toLowerCase();
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ message: "Invalid login details." }, { status: 400 });
    const data = parsed.data;
    const role = data.role;

    if ("step" in data) {
      if (!demoLoginEnabled()) {
        return NextResponse.json({ message: "Demo OTP login is not enabled." }, { status: 503 });
      }
      await connectDB();
      const account = getDemoAccounts()[role];
      const attempt = await consumeLoginAttempt(data.phone, role);
      if (attempt.limited) {
        return NextResponse.json(
          { message: "Too many sign-in attempts. Try again later." },
          { status: 429, headers: { "Retry-After": String(attempt.retryAfterSeconds) } },
        );
      }
      const phone = normalizePhone(data.phone);
      if (phone !== account.phone && !account.aliases.includes(phone as never)) {
        return NextResponse.json({ message: "Invalid mobile number for this login." }, { status: 401 });
      }
      if (data.step === "credentials") {
        return NextResponse.json({
          success: true,
          otpRequired: true,
          otpHint: process.env.NODE_ENV === "production" ? "" : account.otp,
          message: `Demo OTP sent to ${data.phone}.`,
        });
      }
      if (data.otp !== account.otp) {
        return NextResponse.json({ message: "Invalid OTP." }, { status: 401 });
      }
      await clearLoginAttempts(attempt.key);
      await createSession({ id: `demo-${role}`, name: account.name, username: account.phone, role });
      return NextResponse.json({ success: true, redirectUrl: `/${role}/dashboard` });
    }

    const username = "phone" in data
      ? getLoginUsername(role, normalizePhone(data.phone))
      : data.username;
    const password = data.password;
    await connectDB();
    const attempt = await consumeLoginAttempt("phone" in data ? normalizePhone(data.phone) : username, role);
    if (attempt.limited) {
      return NextResponse.json(
        { message: "Too many sign-in attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(attempt.retryAfterSeconds) } },
      );
    }
    if ("phone" in data && normalizePhone(data.phone) !== getLoginPhone(role)) {
      return NextResponse.json({ message: "Invalid mobile number or password." }, { status: 401 });
    }
    const user = await User.findOne({ username: username.toLowerCase(), role, isActive: true }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) {
      const message = "phone" in data ? "Invalid mobile number or password." : "Invalid username or password.";
      return NextResponse.json({ message }, { status: 401 });
    }
    await clearLoginAttempts(attempt.key);
    await createSession({ id: user._id.toString(), name: user.name, username: user.username, role: user.role });
    return NextResponse.json({ success: true, redirectUrl: `/${role}/dashboard` });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    console.error("Login failed:", error);
    return NextResponse.json({ message: "Unable to sign in. Please try again." }, { status: 500 });
  }
}
