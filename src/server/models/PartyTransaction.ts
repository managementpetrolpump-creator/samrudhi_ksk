import mongoose, { Schema, Model } from "mongoose";

export interface IPartyTransaction {
  partyId: mongoose.Types.ObjectId;
  partyName: string;
  type: "debit" | "credit";
  amountPaise: number;
  dateKey: string;
  transactionDate: Date;
  sourceType: "expense" | "opening" | "payment" | "advance" | "advance_applied" | "correction";
  sourceId?: string;
  advanceId?: mongoose.Types.ObjectId;
  description?: string;
  referenceNumber?: string;
  createdBy: mongoose.Types.ObjectId;
  reversedAt?: Date;
  reversalReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const PartyTransactionSchema = new Schema<IPartyTransaction>({
  partyId: { type: Schema.Types.ObjectId, ref: "Party", required: true, index: true },
  partyName: { type: String, required: true, trim: true, maxlength: 100 },
  type: { type: String, enum: ["debit", "credit"], required: true },
  amountPaise: { type: Number, required: true, min: 1 },
  dateKey: { type: String, required: true, index: true },
  transactionDate: { type: Date, required: true },
  sourceType: { type: String, enum: ["expense", "opening", "payment", "advance", "advance_applied", "correction"], required: true },
  sourceId: { type: String, trim: true, default: "" },
  advanceId: { type: Schema.Types.ObjectId, ref: "PartyAdvance" },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  referenceNumber: { type: String, trim: true, maxlength: 100, default: "" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  reversedAt: { type: Date },
  reversalReason: { type: String, trim: true, maxlength: 500, default: "" },
}, { timestamps: true });

const PartyTransaction: Model<IPartyTransaction> = mongoose.models.PartyTransaction || mongoose.model<IPartyTransaction>("PartyTransaction", PartyTransactionSchema);
export default PartyTransaction;
