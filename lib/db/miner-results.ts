import type { ParsedMinerLine } from "@/types";
import { parseMinerLine } from "@/lib/parser/parse-miner-line";
import { extractTimestamp } from "@/lib/parser/extract-timestamp";
import type { InsertedRawLog } from "./raw-logs";
import { getOne, nowIso, runSql, withTransaction } from "./index";

const INSERT_SQL = `
  INSERT OR IGNORE INTO miner_results (
    run_id, raw_log_id, timestamp, miner_uid, status, score,
    response_time_ms, processed, reason, norm, rmse, epsilon, ssim, psnr_db, linf, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

export async function parseAndInsertMinerResults(
  runId: string,
  rawLogs: InsertedRawLog[],
): Promise<number> {
  return withTransaction(async () => {
    let parsedCount = 0;

    for (const raw of rawLogs) {
      const { message } = extractTimestamp(raw.rawLog);
      const parsed = parseMinerLine(message);
      if (!parsed) continue;

      const row = toMinerRow(runId, raw.id, raw.timestamp, parsed);
      const changes = await runSql(
        INSERT_SQL,
        [
          row.runId,
          row.rawLogId,
          row.timestamp,
          row.minerUid,
          row.status,
          row.score,
          row.responseTimeMs,
          row.processed,
          row.reason,
          row.norm,
          row.rmse,
          row.epsilon,
          row.ssim,
          row.psnrDb,
          row.linf,
          row.createdAt,
        ],
        { persist: false },
      );

      if (changes > 0) parsedCount += 1;
    }

    return parsedCount;
  });
}

function toMinerRow(
  runId: string,
  rawLogId: number,
  timestamp: string | null,
  parsed: ParsedMinerLine,
) {
  return {
    runId,
    rawLogId,
    timestamp,
    minerUid: parsed.minerUid,
    status: parsed.status,
    score: parsed.score,
    responseTimeMs: parsed.responseTimeMs,
    processed: parsed.processed,
    reason: parsed.reason,
    norm: parsed.norm,
    rmse: parsed.rmse,
    epsilon: parsed.epsilon,
    ssim: parsed.ssim,
    psnrDb: parsed.psnrDb,
    linf: parsed.linf,
    createdAt: nowIso(),
  };
}

export async function countMinerResults(runId: string): Promise<number> {
  const row = await getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM miner_results WHERE run_id = ?",
    [runId],
  );
  return Number(row?.count ?? 0);
}
