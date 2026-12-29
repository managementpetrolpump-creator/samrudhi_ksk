import mongoose, { Model, Schema } from "mongoose";
import type { FuelType } from "@/features/fuel/schemas/inventory";

export interface IFuelPurchase {
  fuelType: FuelType;
  dateKey: string;
  supplierName: string;
  litres: number;
  buyingPricePaise: number;
  totalCostPaise: number;
  invoiceNumber: string;
  remarks: string;
  idempotencyKey?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const FuelPurchaseSchema = new Schema<IFuelPurchase>({
  fuelType: { type: String, enum: ["MS", "HSD"], required: true, index: true },
  dateKey: { type: String, required: true, index: true },
  supplierName: { type: String, trim: true, required: true, maxlength: 150 },
  litres: { type: Number, required: true, min: 0 },
  buyingPricePaise: { type: Number, required: true, min: 1 },
  totalCostPaise: { type: Number, required: true, min: 1 },
  invoiceNumber: { type: String, trim: true, maxlength: 100, default: "" },
  remarks: { type: String, trim: true, maxlength: 500, default: "" },
  idempotencyKey: { type: String, trim: true, maxlength: 100, sparse: true, unique: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

FuelPurchaseSchema.index({ dateKey: -1, createdAt: -1 });

const FuelPurchase: Model<IFuelPurchase> =
  mongoose.models.FuelPurchase || mongoose.model<IFuelPurchase>("FuelPurchase", FuelPurchaseSchema);

export default FuelPurchase;
