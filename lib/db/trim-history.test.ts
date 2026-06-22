import { describe, expect, it } from "vitest";
import { MAX_TABLE_ROWS } from "./trim-history";

describe("trimRunHistory limits", () => {
  it("keeps at most 256 * 100 rows per table", () => {
    expect(MAX_TABLE_ROWS).toBe(25_600);
  });
});
