import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import User from "@/server/models/User";
import { isDuplicateKeyError } from "@/server/errors";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  username: z.string().trim().min(3).max(50),
  password: z.string().min(12).max(128),
});

export async function GET() {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  await connectDB();
  const users = await User.find({ role: "supervisor" })
    .select("name username role isActive createdAt")
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({
    users: users.map(user => ({
      id: user._id.toString(),
      name: user.name,
      username: user.username,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    })),
  });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: "Please provide a valid name, username and password (minimum 12 characters)." }, { status: 400 });
    }
    await connectDB();
    const data = parsed.data;
    const exists = await User.findOne({ username: data.username.toLowerCase() });
    if (exists) return NextResponse.json({ message: "Username already exists." }, { status: 409 });
    const user = await User.create({
      name: data.name,
      username: data.username.toLowerCase(),
      password: await bcrypt.hash(data.password, 12),
      role: "supervisor",
      isActive: true,
    });
    return NextResponse.json({
      success: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        username: user.username,
        role: user.role,
        isActive: user.isActive,
      },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
    if (isDuplicateKeyError(error)) return NextResponse.json({ message: "Username already exists." }, { status: 409 });
    console.error("Supervisor creation failed:", error);
    return NextResponse.json({ message: "Unable to create supervisor account." }, { status: 500 });
  }
}
