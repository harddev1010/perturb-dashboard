import { describe, expect, it } from "vitest";
import { formatLogTime } from "./format";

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
