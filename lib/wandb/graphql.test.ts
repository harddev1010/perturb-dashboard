import { describe, expect, it } from "vitest";
import { entriesFromLogLineEdges } from "./graphql";

describe("entriesFromLogLineEdges", () => {
  it("extracts trimmed lines and W&B timestamps from GraphQL edges", () => {
    const entries = entriesFromLogLineEdges([
      {
        node: {
          line: "uid=1 score=0.5",
          timestamp: "2026-06-22T19:03:23.262Z",
          number: 1,
        },
      },
      { node: { line: "  uid=2 score=0.1  ", number: 2 } },
      { node: { line: "   ", number: 3 } },
      { node: null },
    ]);

    expect(entries).toEqual([
      {
        line: "uid=1 score=0.5",
        wandbTimestamp: "2026-06-22T19:03:23.262Z",
      },
      { line: "uid=2 score=0.1", wandbTimestamp: null },
    ]);
  });
});
