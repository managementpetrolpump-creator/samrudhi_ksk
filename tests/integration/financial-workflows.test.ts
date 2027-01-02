import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { GET as checkHealth } from "@/app/api/health/route";
import type { DailyEntryInput } from "@/features/daily-records/schemas/entry";
import type { DepositInput } from "@/features/deposits/schemas/deposit";
import type { FuelPurchaseInput, FuelStockCountInput } from "@/features/fuel/schemas/inventory";
import { profitLossReportSchema } from "@/features/reports/schemas/report";
import { AppError } from "@/server/errors";
import BankDeposit from "@/server/models/BankDeposit";
import DailyRecord from "@/server/models/DailyRecord";
import LoginAttempt from "@/server/models/LoginAttempt";
import SalaryRecord from "@/server/models/SalaryRecord";
import PumpSettings from "@/server/models/PumpSettings";
import Party from "@/server/models/Party";
import DailyExpense from "@/server/models/DailyExpense";
import PartyPayment from "@/server/models/PartyPayment";
import PartyAdvance from "@/server/models/PartyAdvance";
import PartyTransaction from "@/server/models/PartyTransaction";
import Employee from "@/server/models/Employee";
import Attendance from "@/server/models/Attendance";
import IndianOilTransaction from "@/server/models/IndianOilTransaction";
import FuelPurchase from "@/server/models/FuelPurchase";
import FuelStockCount from "@/server/models/FuelStockCount";
import FuelTankCalibration from "@/server/models/FuelTankCalibration";
import FuelInventoryOpening from "@/server/models/FuelInventoryOpening";
import PumpAccountEntry from "@/server/models/PumpAccountEntry";
import AuditLog, { AUDIT_ACTIVITY_FILTER } from "@/server/models/AuditLog";
import connectDB from "@/server/db/mongodb";
import { createDailyRecord } from "@/server/services/daily-records";
import { createDeposit } from "@/server/services/deposits";
import { createExpense, recordPartyPayment, reversePartyPayment, updateExpense, deleteExpense, givePartyAdvance, reversePartyAdvance, getPartyCreditTotals } from "@/server/services/expenses";
import { attendanceEmployeeExists } from "@/server/services/attendance";
import { getIndianOilSummary, recordIndianOilTransaction, reverseIndianOilTransaction, updateIndianOilTransaction } from "@/server/services/indian-oil";
import { recordFuelPurchase, recordFuelStockCount, saveFuelTankCalibration } from "@/server/services/fuel-inventory";
import { setFuelInventoryOpening } from "@/server/services/fuel-inventory-opening";
import { getProfitLossReport } from "@/server/services/profit-loss";
import { getPumpAccountBalance, getPumpAccountSnapshot, recordPumpAccountMoneyIn, setPumpAccountOpeningBalance } from "@/server/services/pump-account";
import { clearLoginAttempts, consumeLoginAttempt } from "@/server/services/login-rate-limit";

let replicaSet: MongoMemoryReplSet;
let originalMongoUri: string | undefined;

before(async () => {
  originalMongoUri = process.env.MONGODB_URI;
  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, dbName: "samrudhi_ksk", storageEngine: "wiredTiger" },
  });
  process.env.MONGODB_URI = replicaSet.getUri();
  await connectDB();
  const topology = await mongoose.connection.db?.admin().command({ hello: 1 });
  assert.equal(typeof topology?.setName, "string");
  await mongoose.connection.dropDatabase();
  await Promise.all([DailyRecord.init(), BankDeposit.init(), PumpSettings.init(), LoginAttempt.init(), SalaryRecord.init(), Party.init(), DailyExpense.init(), PartyPayment.init(), PartyAdvance.init(), PartyTransaction.init(), Employee.init(), Attendance.init(), IndianOilTransaction.init(), FuelPurchase.init(), FuelStockCount.init(), FuelTankCalibration.init(), FuelInventoryOpening.init(), PumpAccountEntry.init(), AuditLog.init()]);
  await PumpSettings.create({
    key: "main",
    initialMSReading: 1000,
    initialHSDReading: 2000,
    initialCounterCashPaise: 10000,
    msPricePaise: 10000,
    hsdPricePaise: 8000,
  });
});

after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
  if (originalMongoUri === undefined) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = originalMongoUri;
});

test("readiness accepts a transaction-capable MongoDB replica set", async () => {
  const response = await checkHealth();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("Indian Oil entry categories remain separate and audited", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const paymentInput = {
    entryType: "payment" as const,
    dateKey: "2026-12-29",
    amount: 890000,
    paymentMode: "NEFT" as const,
    referenceNumber: "IOCL-PAY-1",
  };
  const payment = await recordIndianOilTransaction(paymentInput, userId, "iocl-payment-idempotency-test");
  const duplicate = await recordIndianOilTransaction(paymentInput, userId, "iocl-payment-idempotency-test");
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.transaction._id.toString(), payment.transaction._id.toString());
  await assert.rejects(
    recordIndianOilTransaction({ ...paymentInput, amount: 800000 }, userId, "iocl-payment-idempotency-test"),
    error => error instanceof AppError && error.status === 409,
  );
  const secondPayment = await recordIndianOilTransaction({
    ...paymentInput,
    amount: 4000,
    referenceNumber: "IOCL-PAY-2",
  }, userId, "iocl-second-payment-idempotency-test");

  const commission = await recordIndianOilTransaction({
    entryType: "commission",
    dateKey: "2026-12-29",
    amount: 125.5,
    paymentMode: "Bank Transfer",
    referenceNumber: "IOCL-COM-1",
  }, userId, "iocl-commission-idempotency-test");
  const logCharge = await recordIndianOilTransaction({
    entryType: "log_charge",
    dateKey: "2026-12-29",
    amount: 350,
    paymentMode: "Bank Transfer",
    referenceNumber: "IOCL-LOG-1",
  }, userId, "iocl-log-charge-idempotency-test");
  const emi = await recordIndianOilTransaction({
    entryType: "emi",
    dateKey: "2026-12-20",
    amount: 1200,
    paymentMode: "NEFT",
    referenceNumber: "PUMP-EMI-1",
  }, userId, "iocl-emi-idempotency-test");

  let summary = await getIndianOilSummary("2026-12-29", "2026-12");
  assert.equal(summary.todayPaymentPaise, 89400000);
  assert.equal(summary.monthPaymentPaise, 89400000);
  assert.equal(summary.totalPaymentPaise, 89400000);
  assert.equal(summary.monthCommissionPaise, 12550);
  assert.equal(summary.totalCommissionPaise, 12550);
  assert.equal(summary.monthLogChargePaise, 35000);
  assert.equal(summary.totalLogChargePaise, 35000);
  assert.equal(summary.monthEmiPaise, 120000);
  assert.equal(summary.totalEmiPaise, 120000);

  await updateIndianOilTransaction(payment.transaction._id.toString(), {
    dateKey: "2026-12-29",
    amount: 900000,
    paymentMode: "RTGS",
    referenceNumber: "IOCL-PAY-1-CORRECTED",
    reason: "Corrected the payment amount and reference.",
  }, userId);
  summary = await getIndianOilSummary("2026-12-29", "2026-12");
  assert.equal(summary.totalPaymentPaise, 90400000);
  assert.equal(summary.totalCommissionPaise, 12550);

  await reverseIndianOilTransaction(payment.transaction._id.toString(), "Duplicate bank confirmation.", userId);
  summary = await getIndianOilSummary("2026-12-29", "2026-12");
  assert.equal(summary.todayPaymentPaise, 400000);
  assert.equal(summary.monthPaymentPaise, 400000);
  assert.equal(summary.totalPaymentPaise, 400000);
  assert.equal(summary.totalCommissionPaise, 12550);
  assert.equal(summary.totalLogChargePaise, 35000);
  assert.equal(summary.totalEmiPaise, 120000);
  assert.equal((await IndianOilTransaction.findById(payment.transaction._id))?.reversedAt instanceof Date, true);
  assert.equal((await IndianOilTransaction.findById(secondPayment.transaction._id))?.reversedAt, undefined);
  assert.equal((await IndianOilTransaction.findById(commission.transaction._id))?.reversedAt, undefined);

  const auditActions = await AuditLog.find({
    recordType: "IndianOilTransaction",
    recordId: { $in: [payment.transaction._id.toString(), secondPayment.transaction._id.toString(), commission.transaction._id.toString(), logCharge.transaction._id.toString(), emi.transaction._id.toString()] },
  })
    .sort({ createdAt: 1 })
    .select("recordId action")
    .lean();
  assert.deepEqual(auditActions.map(item => item.action), ["created", "created", "created", "created", "created", "updated", "reversed"]);
});

test("pump settings persist buying prices separately from selling prices", async () => {
  const settings = await PumpSettings.findOneAndUpdate(
    { key: "main" },
    { msBuyingPricePaise: 8642, hsdBuyingPricePaise: 7531 },
    { returnDocument: "after" },
  );
  assert.equal(settings?.msBuyingPricePaise, 8642);
  assert.equal(settings?.hsdBuyingPricePaise, 7531);
  assert.equal(settings?.msPricePaise, 10000);
  assert.equal(settings?.hsdPricePaise, 8000);
});

test("bulk fuel purchases add stock once and physical counts reconcile it with an audit trail", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const purchaseInput: FuelPurchaseInput = {
    fuelType: "MS",
    dateKey: "2026-12-20",
    supplierName: "Test Fuel Supplier",
    litres: 800.1234,
    buyingPrice: 90.5,
    invoiceNumber: "DEL-1001",
    remarks: "Bulk petrol delivery",
  };
  const first = await recordFuelPurchase(purchaseInput, userId, "fuel-purchase-idempotency-test");
  const duplicate = await recordFuelPurchase(purchaseInput, userId, "fuel-purchase-idempotency-test");
  assert.equal(first.purchase.litres, 800.123);
  assert.equal(first.purchase.buyingPricePaise, 9050);
  assert.equal(first.purchase.totalCostPaise, 7241113);
  assert.equal(duplicate.duplicate, true);
  assert.equal(await FuelPurchase.countDocuments(), 1);
  assert.equal((await PumpSettings.findOne({ key: "main" }))?.msStockLitres, 800.123);
  assert.equal((await PumpSettings.findOne({ key: "main" }))?.msBuyingPricePaise, 9050);
  await assert.rejects(
    recordFuelPurchase({ ...purchaseInput, litres: 50 }, userId, "fuel-purchase-idempotency-test"),
    error => error instanceof AppError && error.status === 409,
  );

  await saveFuelTankCalibration({
    fuelType: "MS",
    points: [
      { dipCm: 0, litres: 0 },
      { dipCm: 18.5, litres: 124.5 },
      { dipCm: 30, litres: 300 },
    ],
  }, userId);
  const countInput: FuelStockCountInput = {
    fuelType: "MS",
    dateKey: "2026-12-21",
    dipCm: 18.5,
    reason: "Routine tank dip",
  };
  const count = await recordFuelStockCount(countInput, userId, "fuel-count-idempotency-test");
  const duplicateCount = await recordFuelStockCount(countInput, userId, "fuel-count-idempotency-test");
  assert.equal(count.stockCount.dipCm, 18.5);
  assert.equal(count.stockCount.bookLitres, 800.123);
  assert.equal(count.stockCount.physicalLitres, 124.5);
  assert.equal(count.stockCount.varianceLitres, -675.623);
  assert.equal(duplicateCount.duplicate, true);
  assert.equal((await PumpSettings.findOne({ key: "main" }))?.msStockLitres, 124.5);
  const changedDipCount = await recordFuelStockCount({
    ...countInput,
    dateKey: "2026-12-22",
    dipCm: 24.25,
  }, userId, "fuel-count-changed-dip-test");
  assert.equal(changedDipCount.stockCount.physicalLitres, 212.25);
  assert.equal((await PumpSettings.findOne({ key: "main" }))?.msStockLitres, 212.25);
  const audit = await AuditLog.find({
    recordType: { $in: ["FuelPurchase", "FuelStockCount"] },
    recordId: { $in: [first.purchase._id.toString(), count.stockCount._id.toString(), changedDipCount.stockCount._id.toString()] },
  }).sort({ createdAt: 1 }).select("recordType action").lean();
  assert.deepEqual(audit.map(entry => [entry.recordType, entry.action]), [
    ["FuelPurchase", "created"],
    ["FuelStockCount", "reconciled"],
    ["FuelStockCount", "reconciled"],
  ]);
});

test("the default IOCL chart reconciles any dip level without a saved custom chart", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const countInput: FuelStockCountInput = {
    fuelType: "HSD",
    dateKey: "2026-12-22",
    dipCm: 26,
    reason: "Routine tank dip",
  };
  const count = await recordFuelStockCount(countInput, userId, "hsd-reference-count-test");

  assert.equal(count.stockCount.physicalLitres, 1537.87);
  assert.equal((await PumpSettings.findOne({ key: "main" }))?.hsdStockLitres, 1537.87);
  const changedDipCount = await recordFuelStockCount(
    { ...countInput, dateKey: "2026-12-23", dipCm: 25.9 },
    userId,
    "hsd-interpolated-count-test",
  );
  assert.equal(changedDipCount.stockCount.physicalLitres, 1529.305);
  assert.equal((await PumpSettings.findOne({ key: "main" }))?.hsdStockLitres, 1529.305);
});

test("pump account opening balance and money-in records build an audited running balance", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const moneyInInput = {
    dateKey: "2026-12-24",
    amount: 250.75,
    note: "Additional operating funds",
  };

  await assert.rejects(
    recordPumpAccountMoneyIn(moneyInInput, userId, "pump-account-before-opening"),
    error => error instanceof AppError && error.status === 409,
  );
  await setPumpAccountOpeningBalance({
    dateKey: "2026-12-01",
    amount: 1000,
    note: "Opening amount from account statement",
  }, userId);
  await setPumpAccountOpeningBalance({
    dateKey: "2026-12-01",
    amount: 1250,
    note: "Corrected to verified account statement",
  }, userId);
  const first = await recordPumpAccountMoneyIn(moneyInInput, userId, "pump-account-money-in-test");
  const duplicate = await recordPumpAccountMoneyIn(moneyInInput, userId, "pump-account-money-in-test");
  assert.equal(first.duplicate, false);
  assert.equal(duplicate.duplicate, true);

  const snapshot = await getPumpAccountSnapshot();
  const balance = await getPumpAccountBalance();
  assert.equal(snapshot.openingBalance?.amountPaise, 125000);
  assert.equal(snapshot.totalMoneyInPaise, 25075);
  assert.equal(snapshot.currentBalancePaise, 150075);
  assert.equal(snapshot.moneyInEntries.length, 1);
  assert.equal(balance.openingBalance?.amountPaise, snapshot.openingBalance?.amountPaise);
  assert.equal(balance.totalMoneyInPaise, snapshot.totalMoneyInPaise);
  assert.equal(balance.currentBalancePaise, snapshot.currentBalancePaise);
  assert.equal(await AuditLog.countDocuments({ recordType: "PumpAccountEntry" }), 3);
});

test("profit and loss values sold fuel, commission, expenses, and inventory loss without double-counting settlements", async t => {
  const userId = new mongoose.Types.ObjectId().toString();
  const dateKey = "2030-01-02";
  const shortageDate = "2030-01-03";
  t.after(async () => {
    await DailyRecord.deleteMany({ dateKey: { $in: [dateKey, shortageDate] } });
  });
  await setFuelInventoryOpening({
    dateKey: "2030-01-01",
    MS: { litres: 100, value: 9000 },
    HSD: { litres: 100, value: 8000 },
    note: "Verified opening tank inventory",
  }, userId);
  await recordFuelPurchase({
    fuelType: "MS",
    dateKey,
    supplierName: "P&L Test Supplier",
    litres: 100,
    buyingPrice: 110,
    invoiceNumber: "PL-2030-01",
  }, userId, "profit-loss-fuel-purchase-test");

  const makeReading = (litres: number, sellingPrice: number) => ({
    opening: 0,
    closing: litres,
    litresSold: litres,
    sellingPrice,
    totalSalesPaise: Math.round(litres * sellingPrice * 100),
  });
  const ms = makeReading(50, 120);
  const hsd = makeReading(50, 100);
  const supervisorId = new mongoose.Types.ObjectId();
  await DailyRecord.create({
    dateKey,
    readings: { MS: ms, HSD: hsd },
    dispenserReadings: [
      { dispenserNumber: 1, fuelType: "MS", ...makeReading(25, 120) },
      { dispenserNumber: 2, fuelType: "MS", ...makeReading(25, 120) },
      { dispenserNumber: 1, fuelType: "HSD", ...makeReading(25, 100) },
      { dispenserNumber: 2, fuelType: "HSD", ...makeReading(25, 100) },
    ],
    totalFuelSalesPaise: ms.totalSalesPaise + hsd.totalSalesPaise,
    cashCollectionPaise: 0,
    onlineCollectionPaise: ms.totalSalesPaise + hsd.totalSalesPaise,
    collectionDifferencePaise: 0,
    openingCounterCashPaise: 10000,
    closingCounterCashPaise: 10000,
    supervisorId,
  });
  await FuelStockCount.create({
    fuelType: "MS",
    dateKey,
    bookLitres: 150,
    physicalLitres: 140,
    varianceLitres: -10,
    reason: "Recorded tank dip loss",
    createdBy: supervisorId,
  });
  await IndianOilTransaction.create([
    {
      entryType: "commission",
      dateKey,
      amountPaise: 50000,
      paymentMode: "Bank Transfer",
      referenceNumber: "PL-COMMISSION",
      createdBy: supervisorId,
    },
    {
      entryType: "payment",
      dateKey,
      amountPaise: 1000000,
      paymentMode: "NEFT",
      referenceNumber: "PL-SUPPLIER-PAYMENT",
      createdBy: supervisorId,
    },
    {
      entryType: "log_charge",
      dateKey,
      amountPaise: 25000,
      paymentMode: "Bank Transfer",
      referenceNumber: "PL-LOG-CHARGE",
      createdBy: supervisorId,
    },
    {
      entryType: "emi",
      dateKey,
      amountPaise: 75000,
      paymentMode: "NEFT",
      referenceNumber: "PL-EMI",
      createdBy: supervisorId,
    },
  ]);
  await DailyExpense.create([
    {
      dateKey,
      category: "maintenance",
      description: "Pump maintenance",
      amountPaise: 50000,
      paidPaise: 50000,
      outstandingPaise: 0,
      advanceAppliedPaise: 0,
      paymentMethod: "cash",
      status: "closed",
      createdBy: supervisorId,
    },
    {
      dateKey,
      category: "staff_advance",
      description: "Advance to staff",
      amountPaise: 30000,
      paidPaise: 30000,
      outstandingPaise: 0,
      advanceAppliedPaise: 0,
      paymentMethod: "cash",
      employeeName: "P&L Test Staff",
      status: "closed",
      createdBy: supervisorId,
    },
  ]);
  await SalaryRecord.create({
    employeeName: "P&L Test Staff",
    month: "2030-01",
    salaryAmountPaise: 50000,
    paidAmountPaise: 50000,
    pendingAmountPaise: 0,
    paymentMethod: "cash",
    paymentDate: new Date("2030-01-02T12:00:00.000Z"),
    createdBy: supervisorId,
  });

  const report = await getProfitLossReport(dateKey, dateKey);
  assert.deepEqual(profitLossReportSchema.parse(report), report);
  assert.equal(report.status, "ready");
  assert.equal(report.sales.MS.revenuePaise, 600000);
  assert.equal(report.sales.MS.costOfSalesPaise, 500000);
  assert.equal(report.sales.MS.closingStockLitres, 140);
  assert.equal(report.sales.MS.closingStockValuePaise, 1400000);
  assert.equal(report.sales.HSD.costOfSalesPaise, 400000);
  assert.equal(report.fuelPurchasesPaise, 1100000);
  assert.equal(report.commissionIncomePaise, 50000);
  assert.equal(report.supplierPaymentsPaise, 1000000);
  assert.equal(report.fuelCostOfSalesPaise, 900000);
  assert.equal(report.inventoryLossPaise, 100000);
  assert.equal(report.operatingExpensesPaise, 50000);
  assert.equal(report.salaryPaidPaise, 50000);
  assert.equal(report.advancesExcludedPaise, 30000);
  assert.equal(report.netProfitPaise, 50000);

  await DailyRecord.create({
    dateKey: shortageDate,
    readings: { MS: makeReading(150, 120), HSD: makeReading(0, 100) },
    dispenserReadings: [
      { dispenserNumber: 1, fuelType: "MS", ...makeReading(75, 120) },
      { dispenserNumber: 2, fuelType: "MS", ...makeReading(75, 120) },
      { dispenserNumber: 1, fuelType: "HSD", ...makeReading(0, 100) },
      { dispenserNumber: 2, fuelType: "HSD", ...makeReading(0, 100) },
    ],
    totalFuelSalesPaise: 1800000,
    cashCollectionPaise: 0,
    onlineCollectionPaise: 1800000,
    collectionDifferencePaise: 0,
    openingCounterCashPaise: 10000,
    closingCounterCashPaise: 10000,
    supervisorId,
  });
  const incompleteReport = await getProfitLossReport(shortageDate, shortageDate);
  assert.deepEqual(profitLossReportSchema.parse(incompleteReport), incompleteReport);
  assert.equal(incompleteReport.status, "inventory_incomplete");
  assert.equal(incompleteReport.netProfitPaise, null);
  assert.equal(incompleteReport.inventoryIssues.some(issue => issue.fuelType === "MS" && issue.litres === 10), true);
});

test("attendance only accepts existing employees", async () => {
  const employee = await Employee.create({
    name: "Attendance Test Employee",
    contactNumber: "9000000000",
    role: "staff",
    joiningDate: new Date("2026-01-01T00:00:00.000Z"),
    status: "active",
  });
  assert.equal(await attendanceEmployeeExists(new mongoose.Types.ObjectId()), false);
  assert.equal(await attendanceEmployeeExists(employee._id), true);
});

test("recent activity excludes demo seed logs without hiding real audit events", async () => {
  const userId = new mongoose.Types.ObjectId();
  await AuditLog.create([
    { userId, action: "seeded demo data", recordType: "system", recordId: "samrudhi-demo", reason: "Prepared complete demo dataset" },
    { userId, action: "created", recordType: "DailyExpense", recordId: "real-expense" },
  ]);
  const records = await AuditLog.find({ ...AUDIT_ACTIVITY_FILTER, userId }).select("recordId").lean();
  assert.deepEqual(records.map(record => record.recordId), ["real-expense"]);
  await AuditLog.deleteMany({ userId });
});

test("daily records and cash deposits remain consistent under concurrent writes", async () => {
  await PumpSettings.updateOne({ key: "main" }, { $set: { msStockLitres: 100, hsdStockLitres: 100 } });
  const supervisorId = new mongoose.Types.ObjectId().toString();
  const entry: DailyEntryInput = {
    dateKey: "2026-12-15",
    dispenser1: {
      MS: { closing: 1010, sellingPrice: 100 },
      HSD: { closing: 2025, sellingPrice: 80 },
    },
    dispenser2: {
      MS: { closing: 10, sellingPrice: 100 },
      HSD: { closing: 25, sellingPrice: 80 },
    },
    cashCollection: 150,
    onlineCollection: 50,
    openingCounterCash: 100,
  };

  const record = await createDailyRecord(entry, supervisorId);
  assert.equal(record.readings.MS.opening, 1000);
  assert.equal(record.readings.HSD.opening, 2000);
  assert.equal(record.dispenserReadings.length, 4);
  assert.equal(record.dispenserReadings.find(reading => reading.dispenserNumber === 1 && reading.fuelType === "MS")?.closing, 1010);
  assert.equal(record.dispenserReadings.find(reading => reading.dispenserNumber === 2 && reading.fuelType === "MS")?.closing, 10);
  assert.equal(record.totalFuelSalesPaise, 600000);
  assert.equal(record.closingCounterCashPaise, 25000);
  const stockAfterDailyRecord = await PumpSettings.findOne({ key: "main" });
  assert.equal(stockAfterDailyRecord?.msStockLitres, 80);
  assert.equal(stockAfterDailyRecord?.hsdStockLitres, 50);
  assert.equal(await AuditLog.countDocuments({ recordType: "DailyRecord", recordId: record._id.toString(), action: "stock deducted" }), 1);
  await assert.rejects(
    createDailyRecord(entry, supervisorId),
    error => error instanceof AppError && error.status === 409,
  );

  const commonDeposit = {
    dateKey: entry.dateKey,
    depositDate: entry.dateKey,
    source: "cash" as const,
    bankName: "Test Bank",
  };
  await assert.rejects(
    createDeposit({ ...commonDeposit, amount: 251 }, supervisorId),
    error => error instanceof AppError && error.status === 400,
  );

  const competingDeposits: DepositInput[] = [
    { ...commonDeposit, amount: 150 },
    { ...commonDeposit, amount: 150 },
  ];
  const results = await Promise.allSettled(competingDeposits.map(deposit => createDeposit(deposit, supervisorId)));
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(results.filter(result => result.status === "rejected").length, 1);

  const cashRecord = await DailyRecord.findOne({ dateKey: entry.dateKey });
  assert.equal(cashRecord?.closingCounterCashPaise, 10000);
  const onlineResult = await createDeposit({ ...commonDeposit, source: "online", amount: 500 }, supervisorId);
  assert.equal(onlineResult.closingCounterCash, 100);
  assert.equal(await BankDeposit.countDocuments({ dateKey: entry.dateKey }), 2);
  assert.equal((await DailyRecord.findOne({ dateKey: entry.dateKey }))?.closingCounterCashPaise, 10000);

  const nextDay: DailyEntryInput = {
    ...entry,
    dateKey: "2026-12-16",
    dispenser1: {
      MS: { ...entry.dispenser1.MS, closing: 1011 },
      HSD: { ...entry.dispenser1.HSD, closing: 2026 },
    },
    dispenser2: {
      MS: { ...entry.dispenser2.MS, closing: 11 },
      HSD: { ...entry.dispenser2.HSD, closing: 26 },
    },
    cashCollection: 0,
    onlineCollection: 0,
    openingCounterCash: 100,
  };
  await createDailyRecord(nextDay, supervisorId);
  const followingDay = await createDailyRecord({
    ...nextDay,
    dateKey: "2026-12-17",
    dispenser1: {
      MS: { ...nextDay.dispenser1.MS, closing: 1012 },
      HSD: { ...nextDay.dispenser1.HSD, closing: 2027 },
    },
    dispenser2: {
      MS: { ...nextDay.dispenser2.MS, closing: 12 },
      HSD: { ...nextDay.dispenser2.HSD, closing: 27 },
    },
  }, supervisorId);
  assert.equal(followingDay.readings.MS.opening, 1022);
  assert.equal(followingDay.readings.HSD.opening, 2052);
  const stockBeforeRejectedEntry = await PumpSettings.findOne({ key: "main" });
  await assert.rejects(
    createDailyRecord({
      ...nextDay,
      dateKey: "2026-12-18",
      dispenser1: {
        MS: { ...nextDay.dispenser1.MS, closing: 1300 },
        HSD: { ...nextDay.dispenser1.HSD, closing: 2027 },
      },
      dispenser2: {
        MS: { ...nextDay.dispenser2.MS, closing: 12 },
        HSD: { ...nextDay.dispenser2.HSD, closing: 27 },
      },
    }, supervisorId),
    error => error instanceof AppError && error.message.includes("Insufficient MS stock"),
  );
  assert.equal(await DailyRecord.exists({ dateKey: "2026-12-18" }), null);
  const stockAfterRejectedEntry = await PumpSettings.findOne({ key: "main" });
  assert.equal(stockAfterRejectedEntry?.msStockLitres, stockBeforeRejectedEntry?.msStockLitres);
  assert.equal(stockAfterRejectedEntry?.hsdStockLitres, stockBeforeRejectedEntry?.hsdStockLitres);
  await assert.rejects(
    createDailyRecord({ ...entry, dateKey: "2026-12-14" }, supervisorId),
    error => error instanceof AppError && error.status === 409,
  );
});

test("party expenses track outstanding balances and close only after full payment", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const result = await createExpense({
    dateKey: "2026-12-25",
    category: "party_outstanding",
    amount: 100,
    partyName: "Party A",
    openingBalance: 50,
  }, userId);

  assert.equal(result.party?.openingBalancePaise, 5000);
  assert.equal(result.party?.outstandingPaise, 15000);
  assert.equal(result.expense.status, "open");

  await recordPartyPayment({
    partyId: result.party?._id.toString() || "",
    amount: 60,
    paymentDate: "2026-12-26",
    method: "upi",
  }, userId);

  const partyAfterPartial = await Party.findById(result.party?._id);
  assert.equal(partyAfterPartial?.outstandingPaise, 9000);
  assert.equal(partyAfterPartial?.status, "open");

  await recordPartyPayment({
    partyId: result.party?._id.toString() || "",
    amount: 90,
    paymentDate: "2026-12-27",
    method: "bank",
  }, userId);

  const partyClosed = await Party.findById(result.party?._id);
  assert.equal(partyClosed?.outstandingPaise, 0);
  assert.equal(partyClosed?.status, "closed");
  assert.equal(await PartyPayment.countDocuments({ partyId: result.party?._id }), 2);
  await assert.rejects(
    recordPartyPayment({
      partyId: result.party?._id.toString() || "",
      amount: 10,
      paymentDate: "2026-12-28",
      method: "cash",
    }, userId),
    error => error instanceof AppError && error.status === 409,
  );
});

test("party payments can target a specific bill and close only that bill", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const firstBill = await createExpense({
    dateKey: "2026-12-25",
    category: "party_credit_purchase",
    amount: 100,
    partyName: "Bill Specific Party",
  }, userId);
  const secondBill = await createExpense({
    dateKey: "2026-12-26",
    category: "party_credit_purchase",
    amount: 75,
    partyName: "Bill Specific Party",
  }, userId);
  const partyId = firstBill.party?._id.toString() || "";

  await recordPartyPayment({
    partyId,
    expenseId: firstBill.expense._id.toString(),
    amount: 40,
    paymentDate: "2026-12-27",
    method: "cash",
  }, userId);

  const firstAfterPartial = await DailyExpense.findById(firstBill.expense._id);
  const secondAfterPartial = await DailyExpense.findById(secondBill.expense._id);
  assert.equal(firstAfterPartial?.outstandingPaise, 6000);
  assert.equal(firstAfterPartial?.paidPaise, 4000);
  assert.equal(secondAfterPartial?.outstandingPaise, 7500);
  assert.equal(secondAfterPartial?.paidPaise, 0);

  await assert.rejects(
    recordPartyPayment({
      partyId,
      expenseId: firstBill.expense._id.toString(),
      amount: 61,
      paymentDate: "2026-12-27",
      method: "cash",
    }, userId),
    error => error instanceof AppError && error.status === 400,
  );

  await recordPartyPayment({
    partyId,
    expenseId: firstBill.expense._id.toString(),
    amount: 60,
    paymentDate: "2026-12-28",
    method: "upi",
  }, userId);
  const firstPaid = await DailyExpense.findById(firstBill.expense._id);
  assert.equal(firstPaid?.outstandingPaise, 0);
  assert.equal(firstPaid?.status, "paid");

  await assert.rejects(
    recordPartyPayment({
      partyId,
      expenseId: firstBill.expense._id.toString(),
      amount: 1,
      paymentDate: "2026-12-29",
      method: "bank",
    }, userId),
    error => error instanceof AppError && error.status === 404,
  );

  const party = await Party.findById(partyId);
  assert.equal(party?.outstandingPaise, 7500);
  assert.equal(party?.status, "open");
});

test("expense edits, reversals, duplicate payments and audit trails remain consistent", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const expense = await createExpense({
    dateKey: "2026-12-25",
    category: "maintenance",
    amount: 125,
    description: "Pump maintenance",
    paymentMethod: "cash",
    referenceNumber: "EXP-125",
    idempotencyKey: "expense-idempotency-test",
  }, userId);
  assert.equal(expense.expense.category, "maintenance");
  assert.equal(expense.expense.paymentMethod, "cash");
  assert.equal(expense.expense.referenceNumber, "EXP-125");

  const duplicateExpense = await createExpense({
    dateKey: "2026-12-25",
    category: "maintenance",
    amount: 125,
    description: "Pump maintenance",
    paymentMethod: "cash",
    idempotencyKey: "expense-idempotency-test",
  }, userId);
  assert.equal(duplicateExpense.duplicate, true);
  assert.equal(duplicateExpense.expense._id.toString(), expense.expense._id.toString());

  await updateExpense(expense.expense._id.toString(), {
    dateKey: "2026-12-25",
    category: "transport",
    amount: 150,
    description: "Transport to depot",
    paymentMethod: "upi",
  }, userId);
  const updated = await DailyExpense.findById(expense.expense._id);
  assert.equal(updated?.category, "transport");
  assert.equal(updated?.amountPaise, 15000);
  assert.equal(updated?.paymentMethod, "upi");

  await deleteExpense(expense.expense._id.toString(), userId, "Duplicate entry");
  const deleted = await DailyExpense.findById(expense.expense._id);
  assert.ok(deleted?.deletedAt);

  const partyExpense = await createExpense({
    dateKey: "2026-12-25",
    category: "party_outstanding",
    amount: 500,
    partyName: "Party Duplicate Test",
  }, userId);
  const partyId = partyExpense.party?._id.toString() || "";
  const first = await recordPartyPayment({
    partyId,
    expenseId: partyExpense.expense._id.toString(),
    amount: 100,
    paymentDate: "2026-12-25",
    method: "bank",
    idempotencyKey: "duplicate-key-test",
  }, userId);
  const duplicate = await recordPartyPayment({
    partyId,
    amount: 100,
    paymentDate: "2026-12-25",
    method: "bank",
    idempotencyKey: "duplicate-key-test",
  }, userId);
  assert.equal(first.payment._id.toString(), duplicate.payment._id.toString());
  assert.equal(first.payment.expenseId?.toString(), partyExpense.expense._id.toString());
  assert.equal(duplicate.duplicate, true);
  assert.equal(await PartyPayment.countDocuments({ partyId, reversedAt: { $exists: false } }), 1);

  await reversePartyPayment(first.payment._id.toString(), userId, "Incorrect entry");
  const partyAfterReverse = await Party.findById(partyId);
  assert.equal(partyAfterReverse?.outstandingPaise, 50000);
  assert.equal(partyAfterReverse?.status, "open");
});

test("staff advances remain daily expenses without creating party balances", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const result = await createExpense({
    dateKey: "2026-12-25",
    category: "staff_advance",
    amount: 75,
    description: "Staff advance",
    employeeName: "Rakesh Kumar",
  }, userId);

  assert.equal(result.expense.category, "staff_advance");
  assert.equal(result.expense.employeeName, "Rakesh Kumar");
  assert.equal(result.expense.partyName, "");
  assert.equal(result.expense.outstandingPaise, 0);
  assert.equal(result.expense.status, "closed");
  assert.equal(result.party, null);
});

test("party advances remain separate and automatically settle future credit purchases", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const partyResult = await createExpense({
    dateKey: "2026-12-25",
    category: "party_credit_purchase",
    amount: 50,
    partyName: "Advance Test Party",
  }, userId);
  assert.equal(partyResult.party?.outstandingPaise, 5000);

  const advance = await givePartyAdvance({
    partyId: partyResult.party?._id.toString() || "",
    amount: 30,
    paymentDate: "2026-12-26",
    method: "bank",
  }, userId);
  assert.equal(advance.party?.advancePaise, 3000);

  const purchase = await createExpense({
    dateKey: "2026-12-27",
    category: "party_credit_purchase",
    amount: 100,
    partyName: "Advance Test Party",
    applyAdvance: true,
  }, userId);
  assert.equal(purchase.expense.advanceAppliedPaise, 3000);
  assert.equal(purchase.expense.paidPaise, 3000);
  assert.equal(purchase.expense.outstandingPaise, 7000);
  assert.equal((await getPartyCreditTotals()).get(partyResult.party?._id.toString() || ""), 15000);

  const partyAfterPurchase = await Party.findById(partyResult.party?._id);
  assert.equal(partyAfterPurchase?.advancePaise, 0);
  assert.equal(partyAfterPurchase?.outstandingPaise, 12000);

  await givePartyAdvance({
    partyId: partyResult.party?._id.toString() || "",
    amount: 20,
    paymentDate: "2026-12-28",
    method: "bank",
  }, userId);
  const purchaseWithoutAdjustment = await createExpense({
    dateKey: "2026-12-29",
    category: "party_credit_purchase",
    amount: 10,
    partyName: "Advance Test Party",
    applyAdvance: false,
  }, userId);
  assert.equal(purchaseWithoutAdjustment.expense.advanceAppliedPaise, 0);
  assert.equal(purchaseWithoutAdjustment.expense.outstandingPaise, 1000);
  const partyWithoutAdjustment = await Party.findById(partyResult.party?._id);
  assert.equal(partyWithoutAdjustment?.advancePaise, 2000);
  assert.equal(partyWithoutAdjustment?.outstandingPaise, 13000);

  await updateExpense(purchase.expense._id.toString(), {
    dateKey: "2026-12-27",
    category: "party_credit_purchase",
    amount: 80,
    partyName: "Advance Test Party",
    applyAdvance: true,
  }, userId);
  const editedPurchase = await DailyExpense.findById(purchase.expense._id);
  assert.equal(editedPurchase?.advanceAppliedPaise, 5000);
  assert.equal(editedPurchase?.paidPaise, 5000);
  assert.equal((await PartyAdvance.findById(advance.advance._id))?.usedPaise, 3000);

  await deleteExpense(purchase.expense._id.toString(), userId, "Duplicate credit purchase");
  const releasedAdvance = await PartyAdvance.findById(advance.advance._id);
  assert.equal(releasedAdvance?.usedPaise, 0);
  assert.equal(releasedAdvance?.remainingPaise, 3000);
  assert.equal((await PartyAdvance.findOne({ partyId: partyResult.party?._id, amountPaise: 2000 }))?.remainingPaise, 2000);
  const partyAfterDelete = await Party.findById(partyResult.party?._id);
  assert.equal(partyAfterDelete?.outstandingPaise, 6000);
  await reversePartyAdvance(advance.advance._id.toString(), userId, "Credit purchase deleted");
  assert.equal((await Party.findById(partyResult.party?._id))?.advancePaise, 2000);
  const secondAdvance = await PartyAdvance.findOne({ partyId: partyResult.party?._id, amountPaise: 2000 });
  assert.ok(secondAdvance);
  await reversePartyAdvance(secondAdvance._id.toString(), userId, "Unused advance cancelled");
  assert.equal((await Party.findById(partyResult.party?._id))?.advancePaise, 0);

  await assert.rejects(
    reversePartyAdvance(advance.advance._id.toString(), userId, "Already reversed"),
    error => error instanceof AppError && error.status === 404,
  );
});

test("login attempts are capped per username and role within the rate window", async () => {
  for (let index = 0; index < 5; index++) {
    const attempt = await consumeLoginAttempt("integration-owner", "owner");
    assert.equal(attempt.limited, false);
  }
  const limited = await consumeLoginAttempt("integration-owner", "owner");
  assert.equal(limited.limited, true);
  assert.ok(limited.retryAfterSeconds > 0);

  await LoginAttempt.updateOne(
    { key: limited.key },
    { $set: { expiresAt: new Date(Date.now() - 1000) } },
  );
  const reset = await consumeLoginAttempt("integration-owner", "owner");
  assert.equal(reset.limited, false);
  await clearLoginAttempts(limited.key);
});
