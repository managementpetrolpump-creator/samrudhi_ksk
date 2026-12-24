import assert from "node:assert/strict";
import test from "node:test";
import { getAppTimezone, getJwtSecret, getMongoUri, usesSecureAuthCookie } from "@/lib/env";
import { dateKeySchema } from "@/lib/validation/date";

function withEnv(name: string, value: string | undefined, callback: () => void) {
  const previous = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  try {
    callback();
  } finally {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  }
}

test("validates MongoDB connection string protocols", () => {
  withEnv("MONGODB_URI", "https://example.com", () => {
    assert.throws(() => getMongoUri(), /mongodb:\/\/ or mongodb\+srv:\/\//);
  });
});

test("requires a sufficiently long session secret", () => {
  withEnv("JWT_SECRET", "short-secret", () => {
    assert.throws(() => getJwtSecret(), /at least 32 characters/);
  });
});

test("rejects unsupported application time zones", () => {
  withEnv("APP_TIMEZONE", "Invalid/Zone", () => {
    assert.throws(() => getAppTimezone(), /supported IANA time zone/);
  });
});

test("uses secure auth cookies by default in production", () => {
  withEnv("AUTH_COOKIE_SECURE", undefined, () => {
    withEnv("NODE_ENV", "production", () => assert.equal(usesSecureAuthCookie(), true));
  });
});

test("rejects impossible calendar dates", () => {
  assert.equal(dateKeySchema.safeParse("2026-02-30").success, false);
  assert.equal(dateKeySchema.safeParse("2026-12-15").success, true);
});
