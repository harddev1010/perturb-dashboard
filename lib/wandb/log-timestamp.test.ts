import { describe, expect, it } from "vitest";
import { resolveLogTimestamp } from "./log-timestamp";

describe("resolveLogTimestamp", () => {
  const embeddedLine =
    "2024-06-22 10:00:00,123 | neurons.validator | INFO | uid=12 status=200 score=0.85";

  it("prefers W&B GraphQL timestamp over embedded log prefix", () => {
    expect(
      resolveLogTimestamp("2026-06-22T19:03:23.500Z", embeddedLine),
    ).toBe("2026-06-22T19:03:23.500Z");
  });

  it("falls back to embedded log prefix when W&B timestamp is missing", () => {
    expect(resolveLogTimestamp(null, embeddedLine)).toBe(
      "2024-06-22 10:00:00,123",
    );
  });

  it("returns null when neither source has a timestamp", () => {
    expect(resolveLogTimestamp(null, "uid=1 score=0.5")).toBeNull();
  });
});
