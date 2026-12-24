import mongoose, { Schema, Model } from "mongoose";

export interface ISalaryRecord {
  employeeName: string;
  month: string;
  salaryAmountPaise: number;
  paidAmountPaise: number;
  pendingAmountPaise: number;
  paymentMethod: "cash" | "online";
  paymentDate: Date;
  remarks?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const SalaryRecordSchema = new Schema<ISalaryRecord>({
  employeeName: { type: String, required: true, trim: true },
  month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  salaryAmountPaise: { type: Number, required: true, min: 0 },
  paidAmountPaise: { type: Number, required: true, min: 0 },
  pendingAmountPaise: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ["cash", "online"], required: true },
  paymentDate: { type: Date, required: true },
  remarks: { type: String, default: "" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

const SalaryRecord: Model<ISalaryRecord> = mongoose.models.SalaryRecord || mongoose.model<ISalaryRecord>("SalaryRecord", SalaryRecordSchema);
export default SalaryRecord;
