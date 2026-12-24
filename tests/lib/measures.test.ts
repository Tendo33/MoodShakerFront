import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { asFigures, estimatePourVolume, formatMeasure, parseNumericAmount } from "@/lib/measures";

describe("measures", () => {
  it("parses integers, decimals, and fractions", () => {
    assert.equal(parseNumericAmount("45"), 45);
    assert.equal(parseNumericAmount("1.5"), 1.5);
    assert.equal(parseNumericAmount("1/2"), 0.5);
    assert.equal(parseNumericAmount("to top"), null);
  });

  it("writes fractions as figures and keeps the words around them apart", () => {
    assert.deepEqual(["1/2", "1 1/2", "about 1/2", "1/4 to 1/2"].map(asFigures), ["½", "1½", "about ½", "¼ to ½"]);
  });

  it("scales and converts volumetric units", () => {
    assert.deepEqual(formatMeasure("45", "ml", "as-written", 2), { amount: "90", unit: "ml" });
    assert.deepEqual(formatMeasure("30", "ml", "oz", 1), { amount: "1", unit: "oz" });
    assert.deepEqual(formatMeasure("30", "ml", "tbsp", 1), { amount: "2", unit: "tbsp" });
    assert.deepEqual(formatMeasure("2", "dash", "oz", 2), { amount: "4", unit: "dash" });
  });

  it("estimates total pour volume across ml and cl ingredients and scales with servings", () => {
    const items = [
      { amount: "45", unit: "ml" },
      { amount: "3", unit: "cl" },
      { amount: "30", unit: "ml" },
      { amount: "1", unit: "slice" },
    ];
    assert.equal(estimatePourVolume(items, "as-written", 1), "105 ml");
    assert.equal(estimatePourVolume(items, "as-written", 2), "210 ml");
    assert.equal(estimatePourVolume(items, "oz", 1), "3.6 oz");
    assert.equal(estimatePourVolume(items, "tbsp", 1), "7 tbsp");
    assert.equal(estimatePourVolume([{ amount: "1", unit: "dash" }], "as-written", 1), null);
  });
});
