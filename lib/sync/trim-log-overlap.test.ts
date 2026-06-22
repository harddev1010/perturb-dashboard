import { describe, expect, it } from "vitest";
import { findLogOverlapLength, trimLogOverlap } from "./trim-log-overlap";

describe("findLogOverlapLength", () => {
  it("finds overlap between stored tail and incoming prefix", () => {
    expect(findLogOverlapLength(["a", "b", "c", "d", "e", "f", "g", "h"], ["g", "h", "i", "j", "k"])).toBe(2);
  });

  it("finds longer overlap when fetch window re-includes stored tail", () => {
    expect(
      findLogOverlapLength(
        ["a", "b", "c", "d", "e", "f", "g", "h"],
        ["c", "d", "e", "f", "g", "h", "i", "j", "k"],
      ),
    ).toBe(6);
  });

  it("returns full fetch length when incoming is already stored", () => {
    expect(findLogOverlapLength(["a", "b", "c"], ["a", "b", "c"])).toBe(3);
  });

  it("returns zero when there is no overlap", () => {
    expect(findLogOverlapLength(["a", "b", "c"], ["x", "y"])).toBe(0);
  });

  it("returns zero when stored tail is empty", () => {
    expect(findLogOverlapLength([], ["a", "b"])).toBe(0);
  });
});

describe("trimLogOverlap", () => {
  it("keeps only lines after the shared overlap", () => {
    const entries = [
      { line: "g", wandbTimestamp: null },
      { line: "h", wandbTimestamp: null },
      { line: "i", wandbTimestamp: null },
      { line: "j", wandbTimestamp: null },
      { line: "k", wandbTimestamp: null },
    ];

    const { trimmed, overlapLength } = trimLogOverlap(
      ["a", "b", "c", "d", "e", "f", "g", "h"],
      entries,
      (entry) => entry.line,
    );

    expect(overlapLength).toBe(2);
    expect(trimmed.map((entry) => entry.line)).toEqual(["i", "j", "k"]);
  });
});
