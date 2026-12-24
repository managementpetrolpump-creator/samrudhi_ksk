import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import connectDB from "../src/server/db/mongodb";
import User from "../src/server/models/User";
import PumpSettings from "../src/server/models/PumpSettings";

async function main() {
  const name = process.env.OWNER_NAME;
  const username = process.env.OWNER_USERNAME;
  const password = process.env.OWNER_PASSWORD;
  if (!name || !username || !password) throw new Error("Set OWNER_NAME, OWNER_USERNAME and OWNER_PASSWORD in .env.local.");
  if (password.length < 12) throw new Error("OWNER_PASSWORD must be at least 12 characters.");
  await connectDB();
  const existing = await User.findOne({ role: "owner" });
  if (existing) { console.log("An owner account already exists. No changes made."); return; }
  await User.create({ name, username: username.toLowerCase(), password: await bcrypt.hash(password, 12), role: "owner", isActive: true });
  const settings = await PumpSettings.findOne({ key: "main" });
  if (!settings) {
    await PumpSettings.create({
      key: "main",
      initialMSReading: Number(process.env.INITIAL_MS_READING ?? 0),
      initialHSDReading: Number(process.env.INITIAL_HSD_READING ?? 0),
      initialCounterCashPaise: Math.round(Number(process.env.INITIAL_COUNTER_CASH ?? 0) * 100),
    });
  }
  console.log("Owner account created successfully. Initial pump settings checked.");
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect(); });
