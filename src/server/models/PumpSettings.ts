import mongoose, { Schema, Model } from "mongoose";

export interface IPumpSettings {
  key: string;
  initialMSReading: number;
  initialHSDReading: number;
  initialCounterCashPaise: number;
  msPricePaise: number;
  hsdPricePaise: number;
  msBuyingPricePaise: number;
  hsdBuyingPricePaise: number;
  msStockLitres: number;
  hsdStockLitres: number;
  msDensity: number;
  hsdDensity: number;
  dailyRecordVersion?: number;
  businessName?: string;
  businessAddress?: string;
  timezone?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const PumpSettingsSchema = new Schema<IPumpSettings>({
  key: { type: String, default: "main", unique: true },
  initialMSReading: { type: Number, required: true, min: 0, default: 0 },
  initialHSDReading: { type: Number, required: true, min: 0, default: 0 },
  initialCounterCashPaise: { type: Number, required: true, min: 0, default: 0 },
  msPricePaise: { type: Number, required: true, min: 0, default: 0 },
  hsdPricePaise: { type: Number, required: true, min: 0, default: 0 },
  msBuyingPricePaise: { type: Number, required: true, min: 0, default: 0 },
  hsdBuyingPricePaise: { type: Number, required: true, min: 0, default: 0 },
  msStockLitres: { type: Number, required: true, min: 0, default: 0 },
  hsdStockLitres: { type: Number, required: true, min: 0, default: 0 },
  msDensity: { type: Number, required: true, min: 0, default: 743.3 },
  hsdDensity: { type: Number, required: true, min: 0, default: 840.2 },
  dailyRecordVersion: { type: Number, required: true, min: 0, default: 0 },
  businessName: { type: String, default: "Samrudhi KSK", trim: true },
  businessAddress: { type: String, default: "", trim: true },
  timezone: { type: String, default: "Asia/Kolkata", trim: true },
}, { timestamps: true });

const PumpSettings: Model<IPumpSettings> = mongoose.models.PumpSettings || mongoose.model<IPumpSettings>("PumpSettings", PumpSettingsSchema);
export default PumpSettings;
