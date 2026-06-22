import { describe, expect, it } from "vitest";
import { normalizeRunId, toParsedRunPath } from "./parse-run-path";

describe("normalizeRunId", () => {
  it("accepts a bare run id", () => {
    expect(normalizeRunId("hyreiq5")).toBe("hyreiq5");
  });

  it("extracts run id from wandb run url", () => {
    expect(
      normalizeRunId(
        "https://wandb.ai/perturb-ai/perturb-validator/runs/hyreiq5?nw=nwuserenava1337dev",
      ),
    ).toBe("hyreiq5");
  });

  it("extracts run id from entity/project/run path", () => {
    expect(normalizeRunId("perturb-ai/perturb-validator/hyreiq5")).toBe(
      "hyreiq5",
    );
  });
});

describe("toParsedRunPath", () => {
  it("builds parsed path with default entity and project", () => {
    expect(toParsedRunPath("hyreiq5")).toEqual({
      entity: "perturb-ai",
      project: "perturb-validator",
      runId: "hyreiq5",
    });
  });
});
