import mongoose, { Schema, Model } from "mongoose";

export interface IPartyAdvance {
  partyId: mongoose.Types.ObjectId;
  partyName: string;
  amountPaise: number;
  usedPaise: number;
  remainingPaise: number;
  paymentDate: Date;
  dateKey: string;
  method: "cash" | "upi" | "bank" | "other";
  referenceNumber?: string;
  remarks?: string;
  idempotencyKey?: string;
  status: "available" | "used" | "reversed";
  reversedAt?: Date;
  reversalReason?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const PartyAdvanceSchema = new Schema<IPartyAdvance>({
  partyId: { type: Schema.Types.ObjectId, ref: "Party", required: true, index: true },
  partyName: { type: String, required: true, trim: true, maxlength: 100 },
  amountPaise: { type: Number, required: true, min: 1 },
  usedPaise: { type: Number, required: true, min: 0, default: 0 },
  remainingPaise: { type: Number, required: true, min: 0, default: 0 },
  paymentDate: { type: Date, required: true },
  dateKey: { type: String, required: true, index: true },
  method: { type: String, enum: ["cash", "upi", "bank", "other"], required: true },
  referenceNumber: { type: String, trim: true, maxlength: 100, default: "" },
  remarks: { type: String, trim: true, maxlength: 500, default: "" },
  idempotencyKey: { type: String, trim: true, maxlength: 100, sparse: true, unique: true },
  status: { type: String, enum: ["available", "used", "reversed"], default: "available" },
  reversedAt: { type: Date },
  reversalReason: { type: String, trim: true, maxlength: 500, default: "" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

const PartyAdvance: Model<IPartyAdvance> = mongoose.models.PartyAdvance || mongoose.model<IPartyAdvance>("PartyAdvance", PartyAdvanceSchema);
export default PartyAdvance;
