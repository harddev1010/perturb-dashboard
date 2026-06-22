import type { AppSettings, SyncResult } from "@/types";
import { hashRawLog } from "@/lib/parser/hash";
import { resolveLogTimestamp } from "@/lib/wandb/log-timestamp";
import { deriveRunId } from "@/lib/wandb/parse-run-path";
import { trimLogOverlap } from "@/lib/sync/trim-log-overlap";
import {
  getRecentRawLogLines,
  insertRawLogs,
  parseAndInsertMinerResults,
  trimRunHistory,
} from "./log-db";
import {
  getAppSettings,
  isInitialSyncDone,
  markInitialSyncDone,
  setLastSuccessfulFetchAt,
  setLastSyncError,
} from "./settings-store";

const INITIAL_SYNC_LINES = 10_000;

let syncInProgress = false;

interface FetchLogsResponse {
  entries: Array<{ line: string; wandbTimestamp: string | null }>;
  source: string;
  error?: string;
}

export async function runClientSync(
  settings: AppSettings = getAppSettings(),
  options?: { lineLimit?: number },
): Promise<SyncResult> {
  if (syncInProgress) {
    return { skipped: true };
  }

  syncInProgress = true;
  const errors: string[] = [];

  try {
    const runId = deriveRunId(settings);

    if (!runId) {
      const error = "Configure a W&B run ID before syncing.";
      setLastSyncError(error);
      return { skipped: false, errors: [error] };
    }

    const lineLimit =
      options?.lineLimit ??
      (isInitialSyncDone(runId) ? settings.fetchSize : INITIAL_SYNC_LINES);

    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wandbRunId: settings.wandbRunId, lineLimit }),
    });

    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      throw new Error(body.error ?? "Sync fetch failed");
    }

    const fetchResult = (await response.json()) as FetchLogsResponse;
    if (fetchResult.error) {
      errors.push(fetchResult.error);
      setLastSyncError(fetchResult.error);
    }

    const storedTail = await getRecentRawLogLines(runId, lineLimit);
    const { trimmed: newEntries, overlapLength } = trimLogOverlap(
      storedTail,
      fetchResult.entries,
      (entry) => entry.line,
    );

    const rawRows = newEntries.map(({ line, wandbTimestamp }) => ({
      runId,
      timestamp: resolveLogTimestamp(wandbTimestamp, line),
      rawLog: line,
      rawHash: hashRawLog(line),
    }));

    const { inserted, duplicatesSkipped } = await insertRawLogs(rawRows);
    const parsedResults = await parseAndInsertMinerResults(runId, inserted);

    let trimResult: Awaited<ReturnType<typeof trimRunHistory>> | undefined;

    if (!fetchResult.error) {
      trimResult = await trimRunHistory(runId);
      setLastSuccessfulFetchAt(new Date().toISOString());
      setLastSyncError(null);
      if (!isInitialSyncDone(runId)) {
        markInitialSyncDone(runId);
      }
    }

    return {
      skipped: false,
      runId,
      fetchedLines: fetchResult.entries.length,
      overlapLines: overlapLength,
      newLines: newEntries.length,
      insertedRaw: inserted.length,
      parsedResults,
      duplicatesSkipped,
      rawLogsRemoved: trimResult?.rawLogsRemoved,
      minerResultsRemoved: trimResult?.minerResultsRemoved,
      errors: errors.length > 0 ? errors : undefined,
      source: fetchResult.source,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    setLastSyncError(message);
    return { skipped: false, errors: [message] };
  } finally {
    syncInProgress = false;
  }
}

/** Fetch the full initial batch (10k lines), not the incremental poll size. */
export async function runClientHardSync(
  settings: AppSettings = getAppSettings(),
): Promise<SyncResult> {
  return runClientSync(settings, { lineLimit: INITIAL_SYNC_LINES });
}
