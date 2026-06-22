import { countMinerResults } from "./miner-results";
import { countRawLogs } from "./raw-logs";
import { getAll, runSql, withTransaction } from "./index";

export const MAX_TABLE_ROWS = 256 * 100;

export interface TrimHistoryResult {
  rawLogsRemoved: number;
  minerResultsRemoved: number;
}

function placeholders(count: number): string {
  return Array(count).fill("?").join(", ");
}

async function deleteByIds(
  table: "raw_logs" | "miner_results",
  ids: number[],
): Promise<number> {
  if (ids.length === 0) {
    return 0;
  }

  return runSql(
    `DELETE FROM ${table} WHERE id IN (${placeholders(ids.length)})`,
    ids,
  );
}

/** Drop oldest rows after sync when history exceeds {@link MAX_TABLE_ROWS}. */
export async function trimRunHistory(runId: string): Promise<TrimHistoryResult> {
  return withTransaction(async () => {
    let rawLogsRemoved = 0;
    let minerResultsRemoved = 0;

    const rawCount = await countRawLogs(runId);
    if (rawCount > MAX_TABLE_ROWS) {
      const excess = rawCount - MAX_TABLE_ROWS;
      const oldRawLogs = await getAll<{ id: number }>(
        `SELECT id FROM raw_logs WHERE run_id = ? ORDER BY id ASC LIMIT ?`,
        [runId, excess],
      );
      const rawLogIds = oldRawLogs.map((row) => row.id);

      if (rawLogIds.length > 0) {
        minerResultsRemoved += await runSql(
          `DELETE FROM miner_results WHERE raw_log_id IN (${placeholders(rawLogIds.length)})`,
          rawLogIds,
        );
        rawLogsRemoved = await deleteByIds("raw_logs", rawLogIds);
      }
    }

    const minerCount = await countMinerResults(runId);
    if (minerCount > MAX_TABLE_ROWS) {
      const excess = minerCount - MAX_TABLE_ROWS;
      const oldResults = await getAll<{ id: number }>(
        `SELECT id FROM miner_results WHERE run_id = ? ORDER BY id ASC LIMIT ?`,
        [runId, excess],
      );
      minerResultsRemoved += await deleteByIds(
        "miner_results",
        oldResults.map((row) => row.id),
      );
    }

    return { rawLogsRemoved, minerResultsRemoved };
  });
}
