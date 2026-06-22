import { describe, expect, it } from "vitest";
import { extractTimestamp } from "./extract-timestamp";
import { parseMinerLine, parseMinerLineFromRaw } from "./parse-miner-line";

const BARE_LINE =
  "uid=254 status=503 score=0.000000 response_time_ms=20000 processed=23421 reason=response_missing_or_status_error norm=0.000000 rmse=0.000000 epsilon=0.000000 ssim=0.000000 psnr_db=0.000000";

const PREFIXED_LINE =
  "2024-06-22 10:00:00,123 | neurons.validator | INFO | uid=12 status=200 score=0.850000 response_time_ms=1500 processed=100 reason=success norm=0.012345 rmse=0.001234 epsilon=0.100000 ssim=0.950000 psnr_db=40.0000";

describe("extractTimestamp", () => {
  it("extracts timestamp and message from logging prefix", () => {
    const result = extractTimestamp(PREFIXED_LINE);
    expect(result.timestamp).toBe("2024-06-22 10:00:00,123");
    expect(result.message).toContain("uid=12");
  });

  it("returns null timestamp for bare lines", () => {
    const result = extractTimestamp(BARE_LINE);
    expect(result.timestamp).toBeNull();
    expect(result.message).toBe(BARE_LINE);
  });
});

describe("parseMinerLine", () => {
  it("parses bare score line", () => {
    const parsed = parseMinerLine(BARE_LINE);
    expect(parsed).toEqual({
      minerUid: 254,
      status: 503,
      score: 0,
      responseTimeMs: 20000,
      processed: 23421,
      reason: "response_missing_or_status_error",
      norm: 0,
      rmse: 0,
      epsilon: 0,
      ssim: 0,
      psnrDb: 0,
      linf: null,
    });
  });

  it("parses prefixed validator line via raw helper", () => {
    const parsed = parseMinerLineFromRaw(PREFIXED_LINE);
    expect(parsed?.minerUid).toBe(12);
    expect(parsed?.score).toBe(0.85);
    expect(parsed?.reason).toBe("success");
  });

  it("handles reordered fields", () => {
    const line = "score=0.500000 uid=99 status=200 reason=success";
    const parsed = parseMinerLine(line);
    expect(parsed?.minerUid).toBe(99);
    expect(parsed?.score).toBe(0.5);
  });

  it("handles missing optional fields", () => {
    const line = "uid=7 status=200 score=0.100000 reason=success";
    const parsed = parseMinerLine(line);
    expect(parsed?.minerUid).toBe(7);
    expect(parsed?.norm).toBeNull();
    expect(parsed?.linf).toBeNull();
  });

  it("keeps zero-score failure rows", () => {
    const parsed = parseMinerLine(BARE_LINE);
    expect(parsed?.score).toBe(0);
    expect(parsed?.reason).toBe("response_missing_or_status_error");
  });

  it("returns null for summary lines", () => {
    const line = "[run_id=abc] loop_summary avg_score=0.1234 block=100";
    expect(parseMinerLine(line)).toBeNull();
  });

  it("returns null for malformed lines", () => {
    expect(parseMinerLine("not a miner line")).toBeNull();
    expect(parseMinerLine("uid=not-a-number score=0.1")).toBeNull();
  });

  it("parses linf when present", () => {
    const line = "uid=3 status=200 score=0.2 linf=0.015000 norm=0.010000";
    const parsed = parseMinerLine(line);
    expect(parsed?.linf).toBe(0.015);
    expect(parsed?.norm).toBe(0.01);
  });
});
