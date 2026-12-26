import mongoose from "mongoose";
import Employee from "@/server/models/Employee";

export async function attendanceEmployeeExists(employeeId: mongoose.Types.ObjectId) {
  return (await Employee.exists({ _id: employeeId })) !== null;
}
