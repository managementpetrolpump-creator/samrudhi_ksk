import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import connectDB from "../src/server/db/mongodb";
import User from "../src/server/models/User";
import Employee from "../src/server/models/Employee";

async function main() {
  await connectDB();
  await User.findOneAndUpdate(
    { role: "supervisor" },
    {
      name: "Samrudhi Supervisor",
      username: "9999999999",
      password: await bcrypt.hash("Supervisor123!", 12),
      role: "supervisor",
      isActive: true,
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  await Employee.findOneAndUpdate(
    { name: "Sunita Nayak" },
    {
      name: "Sunita Nayak",
      contactNumber: "9867123456",
      role: "Supervisor",
      joiningDate: new Date("2023-08-15"),
      status: "active",
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  console.log("Supervisor account and employee record verified.");
}

main()
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => mongoose.disconnect());
