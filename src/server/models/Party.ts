import mongoose, { Schema, Model } from "mongoose";

export interface IParty {
  name: string;
  normalizedName: string;
  contactNumber?: string;
  openingBalancePaise: number;
  outstandingPaise: number;
  paidPaise: number;
  advancePaise: number;
  status: "open" | "closed";
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const PartySchema = new Schema<IParty>({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  normalizedName: { type: String, required: true, trim: true, unique: true, index: true },
  contactNumber: { type: String, trim: true, maxlength: 30, default: "" },
  openingBalancePaise: { type: Number, required: true, min: 0, default: 0 },
  outstandingPaise: { type: Number, required: true, min: 0, default: 0 },
  paidPaise: { type: Number, required: true, min: 0, default: 0 },
  advancePaise: { type: Number, required: true, min: 0, default: 0 },
  status: { type: String, enum: ["open", "closed"], default: "open" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

const Party: Model<IParty> = mongoose.models.Party || mongoose.model<IParty>("Party", PartySchema);
export default Party;
