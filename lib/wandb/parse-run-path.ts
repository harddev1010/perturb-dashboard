import type { ParsedRunPath } from "@/types";

export const WANDB_ENTITY =
  process.env.WANDB_ENTITY?.trim() || "perturb-ai";
export const WANDB_PROJECT =
  process.env.WANDB_PROJECT?.trim() || "perturb-validator";

export function normalizeRunId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.includes("wandb.ai") || trimmed.startsWith("http")) {
    try {
      const url = new URL(trimmed);
      const segments = url.pathname.split("/").filter(Boolean);
      const runsIdx = segments.indexOf("runs");
      if (runsIdx >= 0 && segments[runsIdx + 1]) {
        return segments[runsIdx + 1];
      }
    } catch {
      return null;
    }
  }

  const parts = trimmed.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  if (parts.length >= 3) {
    return parts[parts.length - 1];
  }

  if (parts.length === 1 && !parts[0].includes(" ")) {
    return parts[0];
  }

  return null;
}

export function toParsedRunPath(runId: string): ParsedRunPath | null {
  const normalized = normalizeRunId(runId);
  if (!normalized) return null;

  return {
    entity: WANDB_ENTITY,
    project: WANDB_PROJECT,
    runId: normalized,
  };
}

export function deriveRunId(settings: { wandbRunId: string }): string | null {
  return normalizeRunId(settings.wandbRunId);
}
