import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractSeconds, formatClock } from "@/lib/timers";

describe("timers", () => {
  it("extracts seconds and minutes from Chinese and English recipe steps", () => {
    assert.deepEqual(extractSeconds("用力摇晃 12 秒直到冰凉"), { seconds: 12, label: "12s" });
    assert.deepEqual(extractSeconds("Shake vigorously for 15-20 seconds."), { seconds: 15, label: "15s" });
    assert.deepEqual(extractSeconds("Stir gently for 30s over large ice."), { seconds: 30, label: "30s" });
    assert.deepEqual(extractSeconds("静置浸泡 2 分钟"), { seconds: 120, label: "2m" });
    assert.deepEqual(extractSeconds("Infuse for 5 minutes before straining."), { seconds: 300, label: "5m" });
  });

  it("ignores out-of-range durations and non-timer text", () => {
    assert.equal(extractSeconds("Shake for 2 seconds"), null);
    assert.equal(extractSeconds("Rest for 15 minutes"), null);
    assert.equal(extractSeconds("Garnish with a fresh rosemary sprig."), null);
  });

  it("formats mm:ss clock readouts cleanly", () => {
    assert.equal(formatClock(0), "0:00");
    assert.equal(formatClock(9), "0:09");
    assert.equal(formatClock(75), "1:15");
    assert.equal(formatClock(600), "10:00");
  });
});
