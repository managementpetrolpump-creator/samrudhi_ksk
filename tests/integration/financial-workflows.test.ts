import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { GET as checkHealth } from "@/app/api/health/route";
import type { DailyEntryInput } from "@/features/daily-records/schemas/entry";
import type { DepositInput } from "@/features/deposits/schemas/deposit";
import { AppError } from "@/server/errors";
import BankDeposit from "@/server/models/BankDeposit";
import DailyRecord from "@/server/models/DailyRecord";
import LoginAttempt from "@/server/models/LoginAttempt";
import PumpSettings from "@/server/models/PumpSettings";
import connectDB from "@/server/db/mongodb";
import { createDailyRecord } from "@/server/services/daily-records";
import { createDeposit } from "@/server/services/deposits";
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
  await Promise.all([DailyRecord.init(), BankDeposit.init(), PumpSettings.init(), LoginAttempt.init()]);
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

test("daily records and cash deposits remain consistent under concurrent writes", async () => {
  const supervisorId = new mongoose.Types.ObjectId().toString();
  const entry: DailyEntryInput = {
    dateKey: "2026-12-15",
    MS: { closing: 1010, sellingPrice: 100 },
    HSD: { closing: 2025, sellingPrice: 80 },
    cashCollection: 150,
    onlineCollection: 50,
    openingCounterCash: 100,
  };

  const record = await createDailyRecord(entry, supervisorId);
  assert.equal(record.readings.MS.opening, 1000);
  assert.equal(record.readings.HSD.opening, 2000);
  assert.equal(record.totalFuelSalesPaise, 300000);
  assert.equal(record.closingCounterCashPaise, 25000);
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
    MS: { ...entry.MS, closing: 1011 },
    HSD: { ...entry.HSD, closing: 2026 },
    cashCollection: 0,
    onlineCollection: 0,
    openingCounterCash: 100,
  };
  await createDailyRecord(nextDay, supervisorId);
  const followingDay = await createDailyRecord({
    ...nextDay,
    dateKey: "2026-12-17",
    MS: { ...nextDay.MS, closing: 1012 },
    HSD: { ...nextDay.HSD, closing: 2027 },
  }, supervisorId);
  assert.equal(followingDay.readings.MS.opening, 1011);
  assert.equal(followingDay.readings.HSD.opening, 2026);
  await assert.rejects(
    createDailyRecord({ ...entry, dateKey: "2026-12-14" }, supervisorId),
    error => error instanceof AppError && error.status === 409,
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
