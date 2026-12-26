import mongoose, { Schema, Model } from "mongoose";

export type ExpenseCategory = "food_tea" | "lunch" | "staff_advance" | "transport" | "maintenance" | "electricity" | "miscellaneous" | "advance" | "party_outstanding" | "party_credit_purchase";

export interface IDailyExpense {
  dateKey: string;
  category: ExpenseCategory;
  description: string;
  amountPaise: number;
  paidPaise: number;
  outstandingPaise: number;
  advanceAppliedPaise: number;
  partyId?: mongoose.Types.ObjectId;
  partyName?: string;
  paymentMethod: "cash" | "upi" | "bank";
  employeeName?: string;
  referenceNumber?: string;
  idempotencyKey?: string;
  reversedAt?: Date;
  deletedAt?: Date;
  status: "open" | "paid" | "closed";
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const DailyExpenseSchema = new Schema<IDailyExpense>({
  dateKey: { type: String, required: true, index: true },
  category: { type: String, enum: ["food_tea", "lunch", "staff_advance", "transport", "maintenance", "electricity", "miscellaneous", "advance", "party_outstanding", "party_credit_purchase"], required: true },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  amountPaise: { type: Number, required: true, min: 1 },
  paidPaise: { type: Number, required: true, min: 0, default: 0 },
  outstandingPaise: { type: Number, required: true, min: 0, default: 0 },
  advanceAppliedPaise: { type: Number, required: true, min: 0, default: 0 },
  partyId: { type: Schema.Types.ObjectId, ref: "Party" },
  partyName: { type: String, trim: true, maxlength: 100, default: "" },
  paymentMethod: { type: String, enum: ["cash", "upi", "bank"], required: true, default: "cash" },
  employeeName: { type: String, trim: true, maxlength: 100, default: "" },
  referenceNumber: { type: String, trim: true, maxlength: 100, default: "" },
  idempotencyKey: { type: String, trim: true, maxlength: 100, sparse: true, unique: true },
  reversedAt: { type: Date },
  deletedAt: { type: Date },
  status: { type: String, enum: ["open", "paid", "closed"], default: "open" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

const DailyExpense: Model<IDailyExpense> = mongoose.models.DailyExpense || mongoose.model<IDailyExpense>("DailyExpense", DailyExpenseSchema);
export default DailyExpense;
