import mongoose, { Schema, Model } from "mongoose";
import type { IndianOilEntryType, IndianOilPaymentMode } from "@/features/indian-oil/schemas/transaction";

export interface IIndianOilTransaction {
  entryType: IndianOilEntryType;
  dateKey: string;
  amountPaise: number;
  paymentMode: IndianOilPaymentMode;
  referenceNumber: string;
  remarks: string;
  idempotencyKey?: string;
  reversedAt?: Date;
  reversalReason?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const IndianOilTransactionSchema = new Schema<IIndianOilTransaction>({
  entryType: { type: String, enum: ["payment", "commission", "log_charge", "emi"], required: true, index: true },
  dateKey: { type: String, required: true, index: true },
  amountPaise: { type: Number, required: true, min: 1 },
  paymentMode: { type: String, enum: ["NEFT", "RTGS", "Bank Transfer", "UPI", "Other"], required: true },
  referenceNumber: { type: String, trim: true, maxlength: 100, default: "" },
  remarks: { type: String, trim: true, maxlength: 500, default: "" },
  idempotencyKey: { type: String, trim: true, maxlength: 100, sparse: true, unique: true },
  reversedAt: { type: Date },
  reversalReason: { type: String, trim: true, maxlength: 500, default: "" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

IndianOilTransactionSchema.index({ dateKey: -1, createdAt: -1 });

const IndianOilTransaction: Model<IIndianOilTransaction> =
  mongoose.models.IndianOilTransaction
  || mongoose.model<IIndianOilTransaction>("IndianOilTransaction", IndianOilTransactionSchema);

export default IndianOilTransaction;
