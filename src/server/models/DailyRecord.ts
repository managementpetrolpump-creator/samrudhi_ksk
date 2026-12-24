import mongoose, { Schema, Model } from "mongoose";

export interface IFuelReading {
  opening: number;
  closing: number;
  litresSold: number;
  sellingPrice: number;
  totalSalesPaise: number;
}

export interface IDailyRecord {
  dateKey: string;
  readings: { MS: IFuelReading; HSD: IFuelReading };
  totalFuelSalesPaise: number;
  cashCollectionPaise: number;
  onlineCollectionPaise: number;
  collectionDifferencePaise: number;
  openingCounterCashPaise: number;
  closingCounterCashPaise: number;
  status?: "submitted" | "corrected";
  remarks?: string;
  supervisorId: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const FuelReadingSchema = new Schema({
  opening: { type: Number, required: true, min: 0 },
  closing: { type: Number, required: true, min: 0 },
  litresSold: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  totalSalesPaise: { type: Number, required: true, min: 0 },
}, { _id: false });

const DailyRecordSchema = new Schema<IDailyRecord>({
  dateKey: { type: String, required: true, unique: true, index: true },
  readings: {
    MS: { type: FuelReadingSchema, required: true },
    HSD: { type: FuelReadingSchema, required: true },
  },
  totalFuelSalesPaise: { type: Number, required: true, min: 0 },
  cashCollectionPaise: { type: Number, required: true, min: 0 },
  onlineCollectionPaise: { type: Number, required: true, min: 0 },
  collectionDifferencePaise: { type: Number, required: true },
  openingCounterCashPaise: { type: Number, required: true, min: 0 },
  closingCounterCashPaise: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["submitted", "corrected"], default: "submitted" },
  remarks: { type: String, default: "" },
  supervisorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true });

const DailyRecord: Model<IDailyRecord> = mongoose.models.DailyRecord || mongoose.model<IDailyRecord>("DailyRecord", DailyRecordSchema);
export default DailyRecord;
