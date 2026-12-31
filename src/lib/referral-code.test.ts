import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import { cleanupReferralCode, readReferralInput } from "./referral-code";

describe("referral code", () => {
  test("cleans spaces, hyphens, and lowercase", () => {
    assert.equal(cleanupReferralCode(" a1-b2c "), "A1B2C");
  });

  test("omits an empty invite", () => {
    assert.deepEqual(readReferralInput("  "), { code: null, error: "" });
  });

  test("rejects a short or U-containing code", () => {
    assert.equal(readReferralInput("AB").code, null);
    assert.equal(readReferralInput("ABCDU").code, null);
  });

  test("accepts Crockford aliases that the server folds", () => {
    assert.deepEqual(readReferralInput("oil12"), { code: "OIL12", error: "" });
  });
});
