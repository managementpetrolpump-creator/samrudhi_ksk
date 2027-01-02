import mongoose, { Model, Schema } from "mongoose";

export interface IFuelInventoryOpening {
  key: string;
  dateKey: string;
  msOpeningLitres: number;
  msOpeningValuePaise: number;
  hsdOpeningLitres: number;
  hsdOpeningValuePaise: number;
  note: string;
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const FuelInventoryOpeningSchema = new Schema<IFuelInventoryOpening>({
  key: { type: String, required: true, unique: true, default: "main" },
  dateKey: { type: String, required: true },
  msOpeningLitres: { type: Number, required: true, min: 0 },
  msOpeningValuePaise: { type: Number, required: true, min: 0 },
  hsdOpeningLitres: { type: Number, required: true, min: 0 },
  hsdOpeningValuePaise: { type: Number, required: true, min: 0 },
  note: { type: String, trim: true, required: true, maxlength: 500 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

const FuelInventoryOpening: Model<IFuelInventoryOpening> =
  mongoose.models.FuelInventoryOpening
  || mongoose.model<IFuelInventoryOpening>("FuelInventoryOpening", FuelInventoryOpeningSchema);

export default FuelInventoryOpening;
