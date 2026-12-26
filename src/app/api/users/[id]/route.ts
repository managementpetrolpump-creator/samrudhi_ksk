import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import User from "@/server/models/User";

const schema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await apiRequireRole("owner");
  if (access.response) return access.response;
  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "Invalid supervisor account." }, { status: 400 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid account status." }, { status: 400 });
  }
  await connectDB();
  const user = await User.findOneAndUpdate(
    { _id: id, role: "supervisor" },
    { isActive: parsed.data.isActive },
    { returnDocument: "after" },
  ).select("name username role isActive");
  if (!user) {
    return NextResponse.json({ message: "Supervisor account not found." }, { status: 404 });
  }
  return NextResponse.json({
    success: true,
    user: {
      id: user._id.toString(),
      name: user.name,
      username: user.username,
      role: user.role,
      isActive: user.isActive,
    },
  });
}
