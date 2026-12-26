import mongoose, { Schema, Model } from "mongoose";

export interface IDispenser {
  dispenserNumber: number;
  fuelType: "MS" | "HSD";
  fuelName: string;
  isActive?: boolean;
}

const DispenserSchema = new Schema<IDispenser>({
  dispenserNumber: { type: Number, required: true },
  fuelType: { type: String, enum: ["MS", "HSD"], required: true },
  fuelName: { type: String, required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

DispenserSchema.index({ dispenserNumber: 1, fuelType: 1 }, { unique: true });

const Dispenser: Model<IDispenser> = mongoose.models.Dispenser || mongoose.model<IDispenser>("Dispenser", DispenserSchema);
export default Dispenser;
