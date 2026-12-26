import mongoose, { Schema, Model } from "mongoose";

export interface IPartyPayment {
  partyId: mongoose.Types.ObjectId;
  expenseId?: mongoose.Types.ObjectId;
  partyName: string;
  amountPaise: number;
  paymentDate: Date;
  dateKey: string;
  method: "cash" | "upi" | "bank" | "other";
  referenceNumber?: string;
  remarks?: string;
  idempotencyKey?: string;
  reversedAt?: Date;
  reversalReason?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const PartyPaymentSchema = new Schema<IPartyPayment>({
  partyId: { type: Schema.Types.ObjectId, ref: "Party", required: true, index: true },
  expenseId: { type: Schema.Types.ObjectId, ref: "DailyExpense", index: true },
  partyName: { type: String, required: true, trim: true, maxlength: 100 },
  amountPaise: { type: Number, required: true, min: 1 },
  paymentDate: { type: Date, required: true },
  dateKey: { type: String, required: true, index: true },
  method: { type: String, enum: ["cash", "upi", "bank", "other"], required: true },
  referenceNumber: { type: String, trim: true, maxlength: 100, default: "" },
  remarks: { type: String, trim: true, maxlength: 500, default: "" },
  idempotencyKey: { type: String, trim: true, maxlength: 100, sparse: true, unique: true },
  reversedAt: { type: Date },
  reversalReason: { type: String, trim: true, maxlength: 500, default: "" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

const PartyPayment: Model<IPartyPayment> = mongoose.models.PartyPayment || mongoose.model<IPartyPayment>("PartyPayment", PartyPaymentSchema);
export default PartyPayment;
