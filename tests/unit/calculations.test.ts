import assert from "node:assert/strict";
import test from "node:test";
import { calculateClosingCash, calculateFuel } from "@/lib/calculations";

test("calculates litres and rounds fuel sales to paise", () => {
  assert.deepEqual(calculateFuel({ opening: 1200, closing: 1204.567, price: 100 }), {
    litresSold: 4.567,
    totalSalesPaise: 45670,
    totalSales: 456.7,
  });
});

test("rejects a closing meter reading below the opening reading", () => {
  assert.throws(
    () => calculateFuel({ opening: 1201, closing: 1200, price: 100 }),
    /Closing reading cannot be below opening reading/,
  );
});

test("keeps online collections outside the counter cash calculation", () => {
  assert.equal(calculateClosingCash(500, 300, 250), 550);
});

test("rejects cash deposits above available cash", () => {
  assert.throws(() => calculateClosingCash(100, 50, 151), /Cash deposits exceed available counter cash/);
});
