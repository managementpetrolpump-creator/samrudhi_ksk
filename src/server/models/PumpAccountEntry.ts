import mongoose, { Model, Schema } from "mongoose";

export type PumpAccountEntryType = "opening_balance" | "money_in";

export interface IPumpAccountEntry {
  entryType: PumpAccountEntryType;
  dateKey: string;
  amountPaise: number;
  note: string;
  idempotencyKey?: string;
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const PumpAccountEntrySchema = new Schema<IPumpAccountEntry>({
  entryType: { type: String, enum: ["opening_balance", "money_in"], required: true },
  dateKey: { type: String, required: true, index: true },
  amountPaise: { type: Number, required: true, min: 0 },
  note: { type: String, trim: true, required: true, maxlength: 500 },
  idempotencyKey: { type: String, trim: true, maxlength: 100, sparse: true, unique: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

PumpAccountEntrySchema.index(
  { entryType: 1 },
  {
    unique: true,
    partialFilterExpression: { entryType: "opening_balance" },
    name: "one_pump_account_opening_balance",
  },
);
PumpAccountEntrySchema.index({ entryType: 1, dateKey: -1, createdAt: -1 });

const PumpAccountEntry: Model<IPumpAccountEntry> =
  mongoose.models.PumpAccountEntry
  || mongoose.model<IPumpAccountEntry>("PumpAccountEntry", PumpAccountEntrySchema);

export default PumpAccountEntry;
