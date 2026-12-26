import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import connectDB from "@/server/db/mongodb";
import { apiRequireStaff } from "@/server/permissions";
import Party from "@/server/models/Party";
import PartyTransaction from "@/server/models/PartyTransaction";
import AuditLog from "@/server/models/AuditLog";
import User from "@/server/models/User";
import { withMongoTransaction } from "@/server/db/transaction";

const partySchema = z.object({
  name: z.string().trim().min(1).max(100),
  contactNumber: z.string().trim().max(30).optional(),
  openingBalance: z.number().nonnegative().optional(),
});

export async function GET() {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  await connectDB();
  const parties = await Party.find().sort({ status: 1, name: 1 }).lean();
  const transactions = await PartyTransaction.find({ reversedAt: { $exists: false } }).sort({ transactionDate: -1 }).lean();
  return NextResponse.json({ parties, transactions });
}

export async function POST(request: NextRequest) {
  const access = await apiRequireStaff();
  if (access.response) return access.response;
  try {
    const parsed = partySchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ message: "Invalid party details." }, { status: 400 });
    const data = parsed.data;
    const normalizedName = data.name.replace(/\s+/g, " ").toLowerCase();
    const openingPaise = Math.round((data.openingBalance || 0) * 100);
    const result = await withMongoTransaction(async session => {
      const existing = await Party.findOne({ normalizedName }).session(session);
      if (existing) return { duplicate: true, party: existing };
      let creatorId: mongoose.Types.ObjectId;
      if (mongoose.Types.ObjectId.isValid(access.user!.id)) {
        creatorId = new mongoose.Types.ObjectId(access.user!.id);
      } else {
        const fallback = await User.findOne({ role: "supervisor", isActive: true }).sort({ createdAt: 1 }).select("_id").session(session);
        if (!fallback) throw new Error("No active staff account is available.");
        creatorId = fallback._id;
      }
      const [party] = await Party.create([{ name: data.name, normalizedName, contactNumber: data.contactNumber || "", openingBalancePaise: openingPaise, outstandingPaise: openingPaise, paidPaise: 0, status: openingPaise > 0 ? "open" : "closed", createdBy: creatorId }], { session });
      if (openingPaise > 0) {
        await PartyTransaction.create([{ partyId: party._id, partyName: party.name, type: "debit", amountPaise: openingPaise, dateKey: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()), transactionDate: new Date(), sourceType: "opening", description: "Opening balance", createdBy: creatorId }], { session });
      }
      await AuditLog.create([{ userId: creatorId, action: "created", recordType: "Party", recordId: party._id.toString(), updatedData: party.toObject() }], { session });
      return { duplicate: false, party };
    });
    return NextResponse.json({ success: true, ...result }, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    console.error("Party creation failed:", error);
    return NextResponse.json({ message: "Unable to save party." }, { status: 500 });
  }
}
