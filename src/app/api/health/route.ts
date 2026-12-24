import { NextResponse } from "next/server";
import connectDB from "@/server/db/mongodb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const mongoose = await connectDB();
    const database = mongoose.connection.db;
    if (!database) throw new Error("MongoDB connection is not ready.");
    const topology = await database.admin().command({ hello: 1 });
    if (!topology.setName && topology.msg !== "isdbgrid" && !topology.serviceId) {
      throw new Error("MongoDB deployment does not support transactions.");
    }
    return NextResponse.json(
      { status: "ok" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Readiness check failed:", error);
    return NextResponse.json(
      { status: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
