const test = require("node:test");
const assert = require("node:assert/strict");
const { computeCut, computeStatus, round2, hasMoreThanTwoDecimals } = require("../utils/rules");

test("cutting 35 m from a 100 m roll leaves 65 m", () => {
  const result = computeCut({ remainingLength: 100, cutLength: 35 });
  assert.equal(result.ok, true);
  assert.equal(result.remainingLength, 65);
});

test("refuses a 70 m cut from a 65 m roll", () => {
  const result = computeCut({ remainingLength: 65, cutLength: 70 });
  assert.equal(result.ok, false);
  assert.match(result.message, /Cannot cut 70 m/);
});

test("1000 cuts of 0.1 m leave exactly 0", () => {
  let remaining = 100;

  for (let i = 0; i < 1000; i++) {
    const result = computeCut({ remainingLength: remaining, cutLength: 0.1 });
    assert.equal(result.ok, true);
    remaining = result.remainingLength;
  }

  assert.equal(remaining, 0);
});

test("rejects a zero-length cut", () => {
  const result = computeCut({ remainingLength: 50, cutLength: 0 });
  assert.equal(result.ok, false);
});

test("rejects a negative-length cut", () => {
  const result = computeCut({ remainingLength: 50, cutLength: -5 });
  assert.equal(result.ok, false);
});

test("rejects more than 2 decimal places", () => {
  const result = computeCut({ remainingLength: 50, cutLength: 1.234 });
  assert.equal(result.ok, false);
});

test("allows exactly 2 decimal places", () => {
  const result = computeCut({ remainingLength: 50, cutLength: 1.25 });
  assert.equal(result.ok, true);
  assert.equal(result.remainingLength, 48.75);
});

test("computeStatus returns Finished at zero remaining", () => {
  assert.equal(computeStatus({ remainingLength: 0, minimumStock: 15 }), "Finished");
});

test("computeStatus returns Low Stock at or below the minimum", () => {
  assert.equal(computeStatus({ remainingLength: 10, minimumStock: 15 }), "Low Stock");
  assert.equal(computeStatus({ remainingLength: 15, minimumStock: 15 }), "Low Stock");
});

test("computeStatus returns Available above the minimum", () => {
  assert.equal(computeStatus({ remainingLength: 50, minimumStock: 15 }), "Available");
});

test("round2 avoids floating point drift", () => {
  assert.equal(round2(0.1 + 0.2), 0.3);
});

test("hasMoreThanTwoDecimals detects precision issues", () => {
  assert.equal(hasMoreThanTwoDecimals(35.005), true);
  assert.equal(hasMoreThanTwoDecimals(35.01), false);
  assert.equal(hasMoreThanTwoDecimals(35), false);
});
