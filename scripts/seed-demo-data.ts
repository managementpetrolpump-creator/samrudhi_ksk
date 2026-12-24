import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import connectDB from "../src/server/db/mongodb";
import User from "../src/server/models/User";
import PumpSettings from "../src/server/models/PumpSettings";
import Dispenser from "../src/server/models/Dispenser";
import DailyRecord from "../src/server/models/DailyRecord";
import BankDeposit from "../src/server/models/BankDeposit";
import Employee from "../src/server/models/Employee";
import SalaryRecord from "../src/server/models/SalaryRecord";
import AuditLog from "../src/server/models/AuditLog";

function dateKey(offset: number) {
  const date = new Date("2026-12-24T12:00:00+05:30");
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

async function main() {
  await connectDB();

  let owner = await User.findOne({ role: "owner" });
  if (!owner) {
    owner = await User.create({
      name: process.env.OWNER_NAME || "Samrudhi KSK Owner",
      username: (process.env.OWNER_USERNAME || "8456881889").toLowerCase(),
      password: await bcrypt.hash(process.env.OWNER_PASSWORD || "SamrudhiOwner123!", 12),
      role: "owner",
      isActive: true,
    });
  }

  let supervisor = await User.findOne({ role: "supervisor" });
  if (!supervisor) {
    supervisor = await User.create({
      name: "Samrudhi Supervisor",
      username: "9999999999",
      password: await bcrypt.hash("Supervisor123!", 12),
      role: "supervisor",
      isActive: true,
    });
  }

  await PumpSettings.findOneAndUpdate(
    { key: "main" },
    {
      key: "main",
      msPricePaise: 11044,
      hsdPricePaise: 10215,
      msStockLitres: 7212,
      hsdStockLitres: 15615,
      msDensity: 743.3,
      hsdDensity: 840.2,
      initialMSReading: 48250,
      initialHSDReading: 39120,
      initialCounterCashPaise: 125000,
      businessName: "Samrudhi KSK",
      businessAddress: "At: Kandabada, Po: Beredakia, Ps: Raikia, Dist: Kandhamal, Odisha - 762101",
      timezone: "Asia/Kolkata",
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  await Dispenser.deleteMany({});
  await Dispenser.insertMany([
    { dispenserNumber: 1, fuelType: "MS", fuelName: "Petrol - MS", isActive: true },
    { dispenserNumber: 2, fuelType: "HSD", fuelName: "Diesel - HSD", isActive: true },
  ]);

  await Employee.deleteMany({});
  await Employee.insertMany([
    { name: "Rakesh Kumar", contactNumber: "9876543210", role: "Cashier", joiningDate: new Date("2024-04-10"), status: "active" },
    { name: "Sunita Nayak", contactNumber: "9867123456", role: "Supervisor", joiningDate: new Date("2023-08-15"), status: "active" },
    { name: "Bikash Swain", contactNumber: "9437123456", role: "Pump Operator", joiningDate: new Date("2025-01-20"), status: "active" },
  ]);

  await DailyRecord.deleteMany({});
  await BankDeposit.deleteMany({});
  await SalaryRecord.deleteMany({});
  await AuditLog.deleteMany({});

  let msClosing = 48250;
  let hsdClosing = 39120;
  for (let index = -13; index <= 0; index++) {
    const msLitres = 280 + ((index + 13) % 4) * 35;
    const hsdLitres = 410 + ((index + 13) % 5) * 45;
    const msOpening = msClosing;
    const hsdOpening = hsdClosing;
    msClosing = msOpening + msLitres;
    hsdClosing = hsdOpening + hsdLitres;
    const msSales = msLitres * 11044;
    const hsdSales = hsdLitres * 10215;
    const totalSales = msSales + hsdSales;
    const cashCollection = Math.round(totalSales * 0.62);
    const onlineCollection = totalSales - cashCollection;
    const counterCash = 125000 + cashCollection;

    const record = await DailyRecord.create({
      dateKey: dateKey(index),
      readings: {
        MS: { opening: msOpening, closing: msClosing, litresSold: msLitres, sellingPrice: 110.44, totalSalesPaise: msSales },
        HSD: { opening: hsdOpening, closing: hsdClosing, litresSold: hsdLitres, sellingPrice: 102.15, totalSalesPaise: hsdSales },
      },
      totalFuelSalesPaise: totalSales,
      cashCollectionPaise: cashCollection,
      onlineCollectionPaise: onlineCollection,
      collectionDifferencePaise: 0,
      openingCounterCashPaise: 125000,
      closingCounterCashPaise: counterCash,
      status: "submitted",
      remarks: index === 0 ? "Opening stock and today's sales updated" : "Daily closing submitted",
      supervisorId: supervisor._id,
    });

    if (index === 0 || index % 3 === 0) {
      await BankDeposit.create({
        dailyRecordId: record._id,
        dateKey: dateKey(index),
        depositDate: new Date(`${dateKey(index)}T12:00:00+05:30`),
        amountPaise: index === 0 ? 850000 : Math.round(cashCollection * 0.75),
        source: "cash",
        bankName: "State Bank of India",
        referenceNumber: `SBI${dateKey(index).replace(/-/g, "")}`,
        remarks: "Cash collection deposited",
        enteredBy: supervisor._id,
      });
    }
  }

  await SalaryRecord.insertMany([
    { employeeName: "Rakesh Kumar", month: "2026-12", salaryAmountPaise: 1800000, paidAmountPaise: 1800000, pendingAmountPaise: 0, paymentMethod: "cash", paymentDate: new Date("2026-12-20T12:00:00+05:30"), remarks: "December salary", createdBy: owner._id },
    { employeeName: "Sunita Nayak", month: "2026-12", salaryAmountPaise: 2200000, paidAmountPaise: 2200000, pendingAmountPaise: 0, paymentMethod: "online", paymentDate: new Date("2026-12-20T12:00:00+05:30"), remarks: "December salary", createdBy: owner._id },
    { employeeName: "Bikash Swain", month: "2026-12", salaryAmountPaise: 1500000, paidAmountPaise: 1000000, pendingAmountPaise: 500000, paymentMethod: "cash", paymentDate: new Date("2026-12-22T12:00:00+05:30"), remarks: "Partial payment", createdBy: owner._id },
  ]);

  await AuditLog.create({
    userId: owner._id,
    action: "seeded demo data",
    recordType: "system",
    recordId: "samrudhi-demo",
    updatedData: { msPrice: 110.44, hsdPrice: 102.15, msStockLitres: 7212, hsdStockLitres: 15615 },
    reason: "Prepared complete demo dataset",
  });

  console.log("Demo data seeded: settings, stock, dispensers, 14 daily records, deposits, employees, salaries and audit log.");
}

main()
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => mongoose.disconnect());
