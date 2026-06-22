import {
  getOne,
  lastInsertRowId,
  nowIso,
  runSql,
  withTransaction,
} from "./index";

export interface RawLogInsert {
  runId: string;
  timestamp: string | null;
  rawLog: string;
  rawHash: string;
}

export interface InsertedRawLog {
  id: number;
  rawLog: string;
  timestamp: string | null;
}

const INSERT_SQL = `
  INSERT OR IGNORE INTO raw_logs (run_id, timestamp, raw_log, raw_hash, created_at)
  VALUES (?, ?, ?, ?, ?)
`;

export async function insertRawLogs(
  rows: RawLogInsert[],
): Promise<{ inserted: InsertedRawLog[]; duplicatesSkipped: number }> {
  return withTransaction(async () => {
    const inserted: InsertedRawLog[] = [];
    let duplicatesSkipped = 0;

    for (const row of rows) {
      const createdAt = nowIso();
      const changes = await runSql(
        INSERT_SQL,
        [row.runId, row.timestamp, row.rawLog, row.rawHash, createdAt],
        { persist: false },
      );

      if (changes > 0) {
        inserted.push({
          id: await lastInsertRowId(),
          rawLog: row.rawLog,
          timestamp: row.timestamp,
        });
      } else {
        duplicatesSkipped += 1;
      }
    }

    return { inserted, duplicatesSkipped };
  });
}

export async function countRawLogs(runId: string): Promise<number> {
  const row = await getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM raw_logs WHERE run_id = ?",
    [runId],
  );
  return Number(row?.count ?? 0);
}
