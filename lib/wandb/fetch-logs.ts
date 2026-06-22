import type { WandbFetchSettings } from "@/types";
import { fetchConsoleLogLines, type WandbLogLine } from "./graphql";
import { toParsedRunPath } from "./parse-run-path";

export interface FetchWandbLogsResult {
  entries: WandbLogLine[];
  source: string;
  error?: string;
}

export async function fetchWandbLogs(
  settings: WandbFetchSettings,
  lineLimit: number,
): Promise<FetchWandbLogsResult> {
  try {
    const parsed = toParsedRunPath(settings.wandbRunId);
    if (!parsed) {
      return {
        entries: [],
        source: "",
        error: "Configure a W&B run ID before syncing.",
      };
    }

    const result = await fetchConsoleLogLines(parsed, lineLimit);

    return {
      entries: result.entries,
      source: `graphql:logLines(last=${lineLimit}, total=${result.logLineCount ?? "?"})`,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown error fetching W&B logs";
    return {
      entries: [],
      source: settings.wandbRunId,
      error: message,
    };
  }
}
