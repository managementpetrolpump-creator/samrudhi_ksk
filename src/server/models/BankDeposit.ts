import mongoose, { Schema, Model } from "mongoose";

export interface IBankDeposit {
  dailyRecordId: mongoose.Types.ObjectId;
  dateKey: string;
  depositDate: Date;
  amountPaise: number;
  source: "cash" | "online";
  bankName: string;
  referenceNumber?: string;
  remarks?: string;
  enteredBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const BankDepositSchema = new Schema<IBankDeposit>({
  dailyRecordId: { type: Schema.Types.ObjectId, ref: "DailyRecord", required: true, index: true },
  dateKey: { type: String, required: true, index: true },
  depositDate: { type: Date, required: true },
  amountPaise: { type: Number, required: true, min: 1 },
  source: { type: String, enum: ["cash", "online"], required: true },
  bankName: { type: String, required: true, trim: true },
  referenceNumber: { type: String, default: "" },
  remarks: { type: String, default: "" },
  enteredBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

const BankDeposit: Model<IBankDeposit> = mongoose.models.BankDeposit || mongoose.model<IBankDeposit>("BankDeposit", BankDepositSchema);
export default BankDeposit;
