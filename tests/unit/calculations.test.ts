import assert from "node:assert/strict";
import test from "node:test";
import { calculateClosingCash, calculateFuel, calculateLitresFromDip, IOCL_20KL_TANK_CHART, resolveCurrentCounterBalancePaise } from "@/lib/calculations";
import { escapeHtml } from "@/lib/escape-html";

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

test("converts a dip reading using adjacent calibrated tank points", () => {
  const chart = [
    { dipCm: 0, litres: 0 },
    { dipCm: 10, litres: 50 },
    { dipCm: 20, litres: 150 },
  ];
  assert.equal(calculateLitresFromDip(chart, 15), 100);
  assert.equal(calculateLitresFromDip(chart, 20), 150);
});

test("rejects dip measurements outside a valid calibration chart", () => {
  const chart = [
    { dipCm: 0, litres: 0 },
    { dipCm: 10, litres: 50 },
    { dipCm: 20, litres: 150 },
  ];
  assert.throws(() => calculateLitresFromDip(chart, 20.1), /exceeds the calibrated tank depth/);
  assert.throws(() => calculateLitresFromDip([{ dipCm: 0, litres: 0 }], 5), /valid tank dip chart/);
});

test("builds the provided IOCL 20 KL chart and calculates fractional dip readings", () => {
  assert.equal(IOCL_20KL_TANK_CHART.length, 211);
  assert.equal(IOCL_20KL_TANK_CHART[1].litres, 11.97);
  assert.equal(IOCL_20KL_TANK_CHART[10].litres, 375.51);
  assert.equal(IOCL_20KL_TANK_CHART[210].litres, 21628.93);
  assert.equal(calculateLitresFromDip(IOCL_20KL_TANK_CHART, 18.5), 933.725);
});

test("keeps online collections outside the counter cash calculation", () => {
  assert.equal(calculateClosingCash(500, 300, 250), 550);
});

test("rejects cash deposits above available cash", () => {
  assert.throws(() => calculateClosingCash(100, 50, 151), /Cash deposits exceed available counter cash/);
});

test("counter balance uses the latest recorded close before initial cash", () => {
  assert.equal(resolveCurrentCounterBalancePaise(undefined, 125000, 50000), 125000);
  assert.equal(resolveCurrentCounterBalancePaise(0, 125000, 50000), 0);
  assert.equal(resolveCurrentCounterBalancePaise(undefined, undefined, 50000), 50000);
});

test("escapes stored text before rendering it in HTML reports", () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert('x')">&`), "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;");
});
