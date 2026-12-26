import mongoose, { Schema, Model } from "mongoose";

export interface IAttendance {
  employeeId: mongoose.Types.ObjectId;
  dateKey: string;
  status: "present" | "absent";
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const AttendanceSchema = new Schema<IAttendance>({
  employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
  dateKey: { type: String, required: true, index: true },
  status: { type: String, enum: ["present", "absent"], required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

AttendanceSchema.index({ employeeId: 1, dateKey: 1 }, { unique: true });

const Attendance: Model<IAttendance> = mongoose.models.Attendance || mongoose.model<IAttendance>("Attendance", AttendanceSchema);
export default Attendance;
