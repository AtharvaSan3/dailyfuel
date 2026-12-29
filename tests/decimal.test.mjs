import { test } from "node:test";
import assert from "node:assert/strict";
import { DECIMAL_PATTERN, parseDecimal } from "../lib/decimal.ts";

test("both decimal separators work, including leading decimal separators", () => {
  for (const [raw, expected] of [
    ["2,4", 2.4], ["2.4", 2.4], ["20,6", 20.6], ["91,5", 91.5],
    ["0", 0], ["99", 99], [".5", 0.5], [",5", 0.5], [" 1,25 ", 1.25],
  ]) assert.equal(parseDecimal(raw), expected);
});

test("invalid values are rejected instead of silently becoming numbers", () => {
  for (const raw of ["", " ", null, undefined, 2, "-", "2,4.5", "1,2,3",
    "2g", "-1", "Infinity", "NaN", "1e3", "0x10", "2.", ",", "9".repeat(400)]) {
    assert.ok(Number.isNaN(parseDecimal(raw)), String(raw));
  }
});

test("HTML input pattern accepts both formats and rejects malformed decimals", () => {
  const pattern = new RegExp(`^(?:${DECIMAL_PATTERN})$`, "v");
  for (const raw of ["2,4", "2.4", "0", "99", ",5"]) assert.ok(pattern.test(raw));
  for (const raw of ["2,4.5", "2g", "-1", "2."]) assert.ok(!pattern.test(raw));
});
