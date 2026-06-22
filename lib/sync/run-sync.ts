import { hashRawLog } from "@/lib/parser/hash";
import { fetchWandbLogs } from "@/lib/wandb/fetch-logs";
import { resolveLogTimestamp } from "@/lib/wandb/log-timestamp";
import { deriveRunId } from "@/lib/wandb/parse-run-path";
import {
  countMinerResults,
  parseAndInsertMinerResults,
} from "@/lib/db/miner-results";
import {
  countRawLogs,
  getRecentRawLogLines,
  insertRawLogs,
} from "@/lib/db/raw-logs";
import { trimLogOverlap } from "@/lib/sync/trim-log-overlap";
import {
  getAllSettings,
  isInitialSyncDone,
  markInitialSyncDone,
  setLastSuccessfulFetchAt,
  setLastSyncError,
} from "@/lib/db/settings";
import { trimRunHistory } from "@/lib/db/trim-history";
import { nowIso } from "@/lib/db/index";
import type { SyncResult } from "@/types";

const INITIAL_SYNC_LINES = 10_000;

let syncInProgress = false;

export async function runSync(): Promise<SyncResult> {
  if (syncInProgress) {
    return { skipped: true };
  }

  syncInProgress = true;
  const errors: string[] = [];

  try {
    const settings = await getAllSettings();
    const runId = deriveRunId(settings);

    if (!runId) {
      const error = "Configure a W&B run ID before syncing.";
      await setLastSyncError(error);
      return { skipped: false, errors: [error] };
    }

    const lineLimit = (await isInitialSyncDone(runId))
      ? settings.fetchSize
      : INITIAL_SYNC_LINES;

    const fetchResult = await fetchWandbLogs(settings, lineLimit);
    if (fetchResult.error) {
      errors.push(fetchResult.error);
      await setLastSyncError(fetchResult.error);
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
      await setLastSuccessfulFetchAt(nowIso());
      await setLastSyncError(null);
      if (!(await isInitialSyncDone(runId))) {
        await markInitialSyncDone(runId);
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
    await setLastSyncError(message);
    return { skipped: false, errors: [message] };
  } finally {
    syncInProgress = false;
  }
}

export async function getSyncCounts(runId: string | null): Promise<{
  rawLogCount: number;
  minerResultCount: number;
}> {
  if (!runId) {
    return { rawLogCount: 0, minerResultCount: 0 };
  }
  return {
    rawLogCount: await countRawLogs(runId),
    minerResultCount: await countMinerResults(runId),
  };
}
