import mongoose, { Schema, Model } from "mongoose";

export interface IAuditLog {
  userId: mongoose.Types.ObjectId;
  action: string;
  recordType: string;
  recordId: string;
  previousData?: unknown;
  updatedData?: unknown;
  reason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export const AUDIT_ACTIVITY_FILTER = { recordId: { $ne: "samrudhi-demo" } };

const AuditLogSchema = new Schema<IAuditLog>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, required: true },
  recordType: { type: String, required: true },
  recordId: { type: String, required: true },
  previousData: { type: Schema.Types.Mixed },
  updatedData: { type: Schema.Types.Mixed },
  reason: { type: String, default: "" },
}, { timestamps: true });

const AuditLog: Model<IAuditLog> = mongoose.models.AuditLog || mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
export default AuditLog;
