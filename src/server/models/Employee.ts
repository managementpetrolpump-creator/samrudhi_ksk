import mongoose, { Schema, Model } from "mongoose";

export interface IEmployee {
  name: string;
  contactNumber: string;
  role: string;
  joiningDate: Date;
  status: "active" | "inactive";
}

const EmployeeSchema = new Schema<IEmployee>({
  name: { type: String, required: true, trim: true },
  contactNumber: { type: String, required: true, trim: true },
  role: { type: String, required: true, trim: true },
  joiningDate: { type: Date, required: true },
  status: { type: String, enum: ["active", "inactive"], default: "active" },
}, { timestamps: true });

const Employee: Model<IEmployee> = mongoose.models.Employee || mongoose.model<IEmployee>("Employee", EmployeeSchema);
export default Employee;
