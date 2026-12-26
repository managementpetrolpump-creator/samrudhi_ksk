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
import Party from "../src/server/models/Party";
import DailyExpense from "../src/server/models/DailyExpense";
import PartyPayment from "../src/server/models/PartyPayment";
import PartyAdvance from "../src/server/models/PartyAdvance";
import PartyTransaction from "../src/server/models/PartyTransaction";

function dateKey(offset: number) {
  const date = new Date("2026-12-25T12:00:00+05:30");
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
      initialCounterCashPaise: 500000,
      businessName: "Samrudhi KSK",
      businessAddress: "At: Kandabada, Po: Beredakia, Ps: Raikia, Dist: Kandhamal, Odisha - 762101",
      timezone: "Asia/Kolkata",
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  await Dispenser.syncIndexes();
  await Dispenser.deleteMany({});
  await Dispenser.insertMany([
    { dispenserNumber: 1, fuelType: "MS", fuelName: "Dispenser 1 - Petrol - MS", isActive: true },
    { dispenserNumber: 1, fuelType: "HSD", fuelName: "Dispenser 1 - Diesel - HSD", isActive: true },
    { dispenserNumber: 2, fuelType: "MS", fuelName: "Dispenser 2 - Petrol - MS", isActive: true },
    { dispenserNumber: 2, fuelType: "HSD", fuelName: "Dispenser 2 - Diesel - HSD", isActive: true },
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
  for (let index = -30; index <= 0; index++) {
    const msPattern = [380, 420, 390, 480, 520, 430, 360, 410, 440, 390, 470, 520, 450, 480];
    const hsdPattern = [420, 460, 500, 380, 420, 480, 560, 460, 520, 590, 480, 540, 620, 500];
    const patternIndex = (index + 30) % msPattern.length;
    let msLitres = msPattern[patternIndex];
    let hsdLitres = hsdPattern[patternIndex];
    if (index === 0) {
      msLitres = 450;
      hsdLitres = 350;
    }
    const msOpening = msClosing;
    const hsdOpening = hsdClosing;
    msClosing = msOpening + msLitres;
    hsdClosing = hsdOpening + hsdLitres;
    const msSales = msLitres * 11044;
    const hsdSales = hsdLitres * 10215;
    let totalSales = msSales + hsdSales;
    let cashCollection = Math.round(totalSales * 0.62);
    let onlineCollection = totalSales - cashCollection;
    let counterCash = 125000 + cashCollection;
    let msOpeningValue = msOpening;
    let msClosingValue = msClosing;
    let hsdOpeningValue = hsdOpening;
    let hsdClosingValue = hsdClosing;
    let msSalesValue = msSales;
    let hsdSalesValue = hsdSales;
    if (index === 0) {
      msOpeningValue = 25000;
      msClosingValue = 25450;
      hsdOpeningValue = 18000;
      hsdClosingValue = 18350;
      msSalesValue = 4590000;
      hsdSalesValue = 3255000;
      totalSales = msSalesValue + hsdSalesValue;
      cashCollection = 4000000;
      onlineCollection = 3845000;
      counterCash = 1000000;
    }

    const record = await DailyRecord.create({
      dateKey: dateKey(index),
      readings: {
        MS: { opening: msOpeningValue, closing: msClosingValue, litresSold: msLitres, sellingPrice: 110.44, totalSalesPaise: msSalesValue },
        HSD: { opening: hsdOpeningValue, closing: hsdClosingValue, litresSold: hsdLitres, sellingPrice: 102.15, totalSalesPaise: hsdSalesValue },
      },
      dispenserReadings: [
        { dispenserNumber: 1, fuelType: "MS", opening: msOpeningValue, closing: msClosingValue, litresSold: msLitres, sellingPrice: 110.44, totalSalesPaise: msSalesValue },
        { dispenserNumber: 1, fuelType: "HSD", opening: hsdOpeningValue, closing: hsdClosingValue, litresSold: hsdLitres, sellingPrice: 102.15, totalSalesPaise: hsdSalesValue },
        { dispenserNumber: 2, fuelType: "MS", opening: 0, closing: 0, litresSold: 0, sellingPrice: 110.44, totalSalesPaise: 0 },
        { dispenserNumber: 2, fuelType: "HSD", opening: 0, closing: 0, litresSold: 0, sellingPrice: 102.15, totalSalesPaise: 0 },
      ],
      totalFuelSalesPaise: totalSales,
      cashCollectionPaise: cashCollection,
      onlineCollectionPaise: onlineCollection,
      collectionDifferencePaise: 0,
      openingCounterCashPaise: index === 0 ? 500000 : 125000,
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
        amountPaise: index === 0 ? 3300000 : Math.round(cashCollection * 0.75),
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
    { employeeName: "Pump Expenses", month: "2026-12", salaryAmountPaise: 200000, paidAmountPaise: 200000, pendingAmountPaise: 0, paymentMethod: "cash", paymentDate: new Date("2026-12-25T12:00:00+05:30"), remarks: "Today's miscellaneous expense", createdBy: owner._id },
  ]);

  await Promise.all([
    Party.deleteMany({ normalizedName: { $in: ["party a", "party b", "party c", "advance example party"] } }),
  ]);
  await DailyExpense.deleteMany({ partyName: { $in: ["Party A", "Party B", "Party C", "Advance Example Party"] } });
  await PartyPayment.deleteMany({ partyName: { $in: ["Party A", "Party B", "Party C", "Advance Example Party"] } });
  await PartyAdvance.deleteMany({ partyName: { $in: ["Party A", "Party B", "Party C", "Advance Example Party"] } });
  await PartyTransaction.deleteMany({ partyName: { $in: ["Party A", "Party B", "Party C", "Advance Example Party"] } });

  const partyDefinitions = [
    { name: "Party A", contactNumber: "9876500010", paidPaise: 0, outstandingPaise: 1000000, advancePaise: 0, status: "open" as const },
    { name: "Party B", contactNumber: "9876500020", paidPaise: 500000, outstandingPaise: 2000000, advancePaise: 0, status: "open" as const },
    { name: "Party C", contactNumber: "9876500030", paidPaise: 4000000, outstandingPaise: 0, advancePaise: 500000, status: "closed" as const },
    { name: "Advance Example Party", contactNumber: "9876500040", paidPaise: 500000, outstandingPaise: 1500000, advancePaise: 0, status: "open" as const },
  ];
  const parties = await Party.insertMany(partyDefinitions.map(party => ({
    ...party,
    normalizedName: party.name.toLowerCase(),
    openingBalancePaise: party.outstandingPaise + party.paidPaise,
    createdBy: supervisor._id,
  })));
  const partyByName = new Map(parties.map(party => [party.name, party]));

  const a = partyByName.get("Party A")!;
  const b = partyByName.get("Party B")!;
  const c = partyByName.get("Party C")!;
  const d = partyByName.get("Advance Example Party")!;

  const [aExpense, bExpense, cExpense, dCreditExpense] = await DailyExpense.insertMany([
    { dateKey: "2026-12-23", category: "party_credit_purchase", description: "Lubricant and consumables purchased on credit", amountPaise: 1000000, paidPaise: 0, outstandingPaise: 1000000, partyId: a._id, partyName: a.name, status: "open", paymentMethod: "bank", employeeName: "Rakesh Kumar", createdBy: supervisor._id },
    { dateKey: "2026-12-21", category: "party_credit_purchase", description: "Monthly spares purchased on credit", amountPaise: 2500000, paidPaise: 500000, outstandingPaise: 2000000, partyId: b._id, partyName: b.name, status: "open", paymentMethod: "bank", employeeName: "Sunita Nayak", createdBy: supervisor._id },
    { dateKey: "2026-12-20", category: "party_credit_purchase", description: "Equipment and materials purchased on credit", amountPaise: 4000000, paidPaise: 4000000, outstandingPaise: 0, partyId: c._id, partyName: c.name, status: "paid", paymentMethod: "bank", employeeName: "Rakesh Kumar", createdBy: supervisor._id },
    { dateKey: "2026-12-24", category: "party_credit_purchase", description: "Credit purchase with advance adjustment", amountPaise: 2000000, paidPaise: 500000, outstandingPaise: 1500000, advanceAppliedPaise: 500000, partyId: d._id, partyName: d.name, status: "open", paymentMethod: "bank", employeeName: "Sunita Nayak", createdBy: supervisor._id },
  ]);

  await PartyPayment.insertMany([
    { partyId: b._id, partyName: b.name, amountPaise: 500000, paymentDate: new Date("2026-12-22T12:00:00+05:30"), dateKey: "2026-12-22", method: "upi", referenceNumber: "UPI-DEMO-B-5000", remarks: "Partial payment against credit purchase", createdBy: supervisor._id },
    { partyId: c._id, partyName: c.name, amountPaise: 4000000, paymentDate: new Date("2026-12-25T12:00:00+05:30"), dateKey: "2026-12-25", method: "bank", referenceNumber: "NEFT-DEMO-C-40000", remarks: "Full settlement", createdBy: supervisor._id },
  ]);

  await PartyAdvance.insertMany([
    { partyId: c._id, partyName: c.name, amountPaise: 500000, usedPaise: 0, remainingPaise: 500000, paymentDate: new Date("2026-12-25T12:00:00+05:30"), dateKey: "2026-12-25", method: "upi", referenceNumber: "UPI-DEMO-C-ADV-5000", remarks: "Advance available for future credit purchase", status: "available", createdBy: supervisor._id },
    { partyId: d._id, partyName: d.name, amountPaise: 500000, usedPaise: 500000, remainingPaise: 0, paymentDate: new Date("2026-12-23T12:00:00+05:30"), dateKey: "2026-12-23", method: "bank", referenceNumber: "NEFT-DEMO-D-ADV-5000", remarks: "Advance automatically applied to credit purchase", status: "used", createdBy: supervisor._id },
  ]);

  await PartyTransaction.insertMany([
    { partyId: a._id, partyName: a.name, type: "debit", amountPaise: 1000000, dateKey: "2026-12-23", transactionDate: new Date("2026-12-23T12:00:00+05:30"), sourceType: "expense", sourceId: aExpense._id.toString(), description: "Credit purchase", createdBy: supervisor._id },
    { partyId: b._id, partyName: b.name, type: "debit", amountPaise: 2500000, dateKey: "2026-12-21", transactionDate: new Date("2026-12-21T12:00:00+05:30"), sourceType: "expense", sourceId: bExpense._id.toString(), description: "Credit purchase", createdBy: supervisor._id },
    { partyId: b._id, partyName: b.name, type: "credit", amountPaise: 500000, dateKey: "2026-12-22", transactionDate: new Date("2026-12-22T12:00:00+05:30"), sourceType: "payment", description: "Partial payment", createdBy: supervisor._id },
    { partyId: c._id, partyName: c.name, type: "debit", amountPaise: 4000000, dateKey: "2026-12-20", transactionDate: new Date("2026-12-20T12:00:00+05:30"), sourceType: "expense", sourceId: cExpense._id.toString(), description: "Credit purchase", createdBy: supervisor._id },
    { partyId: c._id, partyName: c.name, type: "credit", amountPaise: 4000000, dateKey: "2026-12-25", transactionDate: new Date("2026-12-25T12:00:00+05:30"), sourceType: "payment", description: "Full settlement", createdBy: supervisor._id },
    { partyId: d._id, partyName: d.name, type: "debit", amountPaise: 2000000, dateKey: "2026-12-24", transactionDate: new Date("2026-12-24T12:00:00+05:30"), sourceType: "expense", sourceId: dCreditExpense._id.toString(), description: "Credit purchase", createdBy: supervisor._id },
    { partyId: d._id, partyName: d.name, type: "credit", amountPaise: 500000, dateKey: "2026-12-24", transactionDate: new Date("2026-12-24T12:00:00+05:30"), sourceType: "advance_applied", sourceId: dCreditExpense._id.toString(), description: "Advance automatically applied", createdBy: supervisor._id },
  ]);

  await DailyExpense.insertMany([
    { dateKey: "2026-12-26", category: "food_tea", description: "Morning tea and snacks", amountPaise: 35000, paidPaise: 0, outstandingPaise: 0, status: "closed", paymentMethod: "cash", employeeName: "Rakesh Kumar", createdBy: supervisor._id },
    { dateKey: "2026-12-26", category: "lunch", description: "Staff lunch", amountPaise: 120000, paidPaise: 0, outstandingPaise: 0, status: "closed", paymentMethod: "cash", employeeName: "Pump Staff", createdBy: supervisor._id },
    { dateKey: "2026-12-25", category: "transport", description: "Fuel pickup transport", amountPaise: 80000, paidPaise: 0, outstandingPaise: 0, status: "closed", paymentMethod: "upi", employeeName: "Bikash Swain", createdBy: supervisor._id },
    { dateKey: "2026-12-24", category: "maintenance", description: "Dispenser hose servicing", amountPaise: 250000, paidPaise: 0, outstandingPaise: 0, status: "closed", paymentMethod: "bank", employeeName: "Maintenance Vendor", createdBy: supervisor._id },
  ]);

  await AuditLog.create({
    userId: owner._id,
    action: "seeded demo data",
    recordType: "system",
    recordId: "samrudhi-demo",
    updatedData: { msPrice: 110.44, hsdPrice: 102.15, msStockLitres: 7212, hsdStockLitres: 15615 },
    reason: "Prepared complete demo dataset",
  });

  console.log("Demo data seeded: settings, stock, dispensers, 31 daily records, deposits, employees, salaries and audit log.");
}

main()
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => mongoose.disconnect());
