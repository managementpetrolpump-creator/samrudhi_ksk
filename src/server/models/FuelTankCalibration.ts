import mongoose, { Model, Schema } from "mongoose";
import type { FuelType } from "@/features/fuel/schemas/inventory";
import type { DipCalibrationPoint } from "@/lib/calculations";

export interface IFuelTankCalibration {
  fuelType: FuelType;
  points: DipCalibrationPoint[];
  updatedBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const CalibrationPointSchema = new Schema<DipCalibrationPoint>({
  dipCm: { type: Number, required: true, min: 0 },
  litres: { type: Number, required: true, min: 0 },
}, { _id: false });

const FuelTankCalibrationSchema = new Schema<IFuelTankCalibration>({
  fuelType: { type: String, enum: ["MS", "HSD"], required: true, unique: true },
  points: { type: [CalibrationPointSchema], required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

const FuelTankCalibration: Model<IFuelTankCalibration> =
  mongoose.models.FuelTankCalibration
  || mongoose.model<IFuelTankCalibration>("FuelTankCalibration", FuelTankCalibrationSchema);

export default FuelTankCalibration;
