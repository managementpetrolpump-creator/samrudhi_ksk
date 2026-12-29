import mongoose, { Model, Schema } from "mongoose";
import type { FuelType } from "@/features/fuel/schemas/inventory";
export type { FuelType } from "@/features/fuel/schemas/inventory";

export interface IFuelStockCount {
  fuelType: FuelType;
  dateKey: string;
  dipCm?: number;
  bookLitres: number;
  physicalLitres: number;
  varianceLitres: number;
  reason: string;
  idempotencyKey?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const FuelStockCountSchema = new Schema<IFuelStockCount>({
  fuelType: { type: String, enum: ["MS", "HSD"], required: true, index: true },
  dateKey: { type: String, required: true, index: true },
  dipCm: { type: Number, min: 0 },
  bookLitres: { type: Number, required: true, min: 0 },
  physicalLitres: { type: Number, required: true, min: 0 },
  varianceLitres: { type: Number, required: true },
  reason: { type: String, trim: true, required: true, maxlength: 500 },
  idempotencyKey: { type: String, trim: true, maxlength: 100, sparse: true, unique: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

FuelStockCountSchema.index({ dateKey: -1, createdAt: -1 });

const FuelStockCount: Model<IFuelStockCount> =
  mongoose.models.FuelStockCount || mongoose.model<IFuelStockCount>("FuelStockCount", FuelStockCountSchema);

export default FuelStockCount;
