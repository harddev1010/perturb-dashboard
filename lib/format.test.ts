import { describe, expect, it } from "vitest";
import { formatLogTime, formatLogTimeOnly, formatNormK } from "./format";

describe("formatLogTime", () => {
  it("formats ISO timestamps without T, Z, or milliseconds", () => {
    expect(formatLogTime("2026-06-22T18:58:06.722Z")).toBe("2026-06-22 18:58:06");
  });

  it("formats python logging timestamps", () => {
    expect(formatLogTime("2026-06-22 18:58:06,722")).toBe("2026-06-22 18:58:06");
  });

  it("returns dash for empty values", () => {
    expect(formatLogTime(null)).toBe("—");
  });
});

describe("formatLogTimeOnly", () => {
  it("returns only the clock time", () => {
    expect(formatLogTimeOnly("2026-06-22T18:58:06.722Z")).toBe("18:58:06");
  });
});

describe("formatNormK", () => {
  it("rounds norm * 256", () => {
    expect(formatNormK(0.003922)).toBe("1");
    expect(formatNormK(0.015625)).toBe("4");
  });

  it("returns dash for empty values", () => {
    expect(formatNormK(null)).toBe("—");
  });
});
