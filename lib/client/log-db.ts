import type { ParsedMinerLine } from "@/types";
import { extractTimestamp } from "@/lib/parser/extract-timestamp";
import { parseMinerLine } from "@/lib/parser/parse-miner-line";

const DB_NAME = "perturb-score-viewer";
const DB_VERSION = 1;

export interface RawLogRecord {
  id?: number;
  runId: string;
  timestamp: string | null;
  rawLog: string;
  rawHash: string;
  createdAt: string;
}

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

export interface MinerResultRecord {
  id?: number;
  runId: string;
  rawLogId: number;
  timestamp: string | null;
  minerUid: number;
  status: number | null;
  score: number | null;
  responseTimeMs: number | null;
  processed: number | null;
  reason: string | null;
  norm: number | null;
  rmse: number | null;
  epsilon: number | null;
  ssim: number | null;
  psnrDb: number | null;
  linf: number | null;
  createdAt: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains("raw_logs")) {
        const store = db.createObjectStore("raw_logs", {
          keyPath: "id",
          autoIncrement: true,
        });
        store.createIndex("by_run_id", "runId", { unique: false });
        store.createIndex("by_run_hash", ["runId", "rawHash"], { unique: true });
        store.createIndex("by_run_id_id", ["runId", "id"], { unique: false });
      }

      if (!db.objectStoreNames.contains("miner_results")) {
        const store = db.createObjectStore("miner_results", {
          keyPath: "id",
          autoIncrement: true,
        });
        store.createIndex("by_run_id", "runId", { unique: false });
        store.createIndex("by_run_uid", ["runId", "minerUid"], { unique: false });
        store.createIndex("by_raw_log_id", "rawLogId", { unique: true });
        store.createIndex("by_run_id_id", ["runId", "id"], { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

function txDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed"));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
  });
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

export async function insertRawLogs(
  rows: RawLogInsert[],
): Promise<{ inserted: InsertedRawLog[]; duplicatesSkipped: number }> {
  const db = await openDb();
  const tx = db.transaction("raw_logs", "readwrite");
  const store = tx.objectStore("raw_logs");
  const inserted: InsertedRawLog[] = [];
  let duplicatesSkipped = 0;

  for (const row of rows) {
    const existing = await idbRequest(
      store.index("by_run_hash").get([row.runId, row.rawHash]),
    );
    if (existing !== undefined) {
      duplicatesSkipped += 1;
      continue;
    }

    const record: RawLogRecord = {
      runId: row.runId,
      timestamp: row.timestamp,
      rawLog: row.rawLog,
      rawHash: row.rawHash,
      createdAt: nowIso(),
    };
    const id = await idbRequest(store.add(record));
    inserted.push({
      id: Number(id),
      rawLog: row.rawLog,
      timestamp: row.timestamp,
    });
  }

  await txDone(tx);
  return { inserted, duplicatesSkipped };
}

export async function getRecentRawLogLines(
  runId: string,
  limit: number,
): Promise<string[]> {
  if (limit <= 0) {
    return [];
  }

  const db = await openDb();
  const tx = db.transaction("raw_logs", "readonly");
  const index = tx.objectStore("raw_logs").index("by_run_id_id");
  const range = IDBKeyRange.bound(
    [runId, 0],
    [runId, Number.MAX_SAFE_INTEGER],
  );

  const lines: string[] = [];
  await new Promise<void>((resolve, reject) => {
    const request = index.openCursor(range, "prev");
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor && lines.length < limit) {
        lines.push((cursor.value as RawLogRecord).rawLog);
        cursor.continue();
        return;
      }
      resolve();
    };
    request.onerror = () => reject(request.error);
  });

  await txDone(tx);
  return lines.reverse();
}

export async function countRawLogs(runId: string): Promise<number> {
  const db = await openDb();
  const tx = db.transaction("raw_logs", "readonly");
  const count = await idbRequest(
    tx.objectStore("raw_logs").index("by_run_id").count(runId),
  );
  await txDone(tx);
  return count;
}

export async function countMinerResults(runId: string): Promise<number> {
  const db = await openDb();
  const tx = db.transaction("miner_results", "readonly");
  const count = await idbRequest(
    tx.objectStore("miner_results").index("by_run_id").count(runId),
  );
  await txDone(tx);
  return count;
}

function toMinerRow(
  runId: string,
  rawLogId: number,
  timestamp: string | null,
  parsed: ParsedMinerLine,
): MinerResultRecord {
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

export async function parseAndInsertMinerResults(
  runId: string,
  rawLogs: InsertedRawLog[],
): Promise<number> {
  const db = await openDb();
  const tx = db.transaction("miner_results", "readwrite");
  const store = tx.objectStore("miner_results");
  let parsedCount = 0;

  for (const raw of rawLogs) {
    const { message } = extractTimestamp(raw.rawLog);
    const parsed = parseMinerLine(message);
    if (!parsed) continue;

    const existing = await idbRequest(store.index("by_raw_log_id").get(raw.id));
    if (existing !== undefined) continue;

    await idbRequest(store.add(toMinerRow(runId, raw.id, raw.timestamp, parsed)));
    parsedCount += 1;
  }

  await txDone(tx);
  return parsedCount;
}

async function collectIdsByRun(
  storeName: "raw_logs" | "miner_results",
  runId: string,
  direction: IDBCursorDirection,
  limit: number,
): Promise<number[]> {
  const db = await openDb();
  const tx = db.transaction(storeName, "readonly");
  const index = tx.objectStore(storeName).index("by_run_id_id");
  const range = IDBKeyRange.bound(
    [runId, 0],
    [runId, Number.MAX_SAFE_INTEGER],
  );
  const ids: number[] = [];

  await new Promise<void>((resolve, reject) => {
    const request = index.openCursor(range, direction);
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor && ids.length < limit) {
        ids.push((cursor.value as { id: number }).id);
        cursor.continue();
        return;
      }
      resolve();
    };
    request.onerror = () => reject(request.error);
  });

  await txDone(tx);
  return ids;
}

async function deleteByIds(
  storeName: "raw_logs" | "miner_results",
  ids: number[],
): Promise<number> {
  if (ids.length === 0) {
    return 0;
  }

  const db = await openDb();
  const tx = db.transaction(storeName, "readwrite");
  const store = tx.objectStore(storeName);

  for (const id of ids) {
    await idbRequest(store.delete(id));
  }

  await txDone(tx);
  return ids.length;
}

async function deleteMinerResultsByRawLogIds(rawLogIds: number[]): Promise<number> {
  if (rawLogIds.length === 0) {
    return 0;
  }

  const db = await openDb();
  const tx = db.transaction("miner_results", "readwrite");
  const index = tx.objectStore("miner_results").index("by_raw_log_id");
  const store = tx.objectStore("miner_results");
  let removed = 0;

  for (const rawLogId of rawLogIds) {
    const existing = (await idbRequest(index.get(rawLogId))) as
      | MinerResultRecord
      | undefined;
    if (existing?.id !== undefined) {
      await idbRequest(store.delete(existing.id));
      removed += 1;
    }
  }

  await txDone(tx);
  return removed;
}

export const MAX_TABLE_ROWS = 256 * 100;

export interface TrimHistoryResult {
  rawLogsRemoved: number;
  minerResultsRemoved: number;
}

export async function trimRunHistory(runId: string): Promise<TrimHistoryResult> {
  let rawLogsRemoved = 0;
  let minerResultsRemoved = 0;

  const rawCount = await countRawLogs(runId);
  if (rawCount > MAX_TABLE_ROWS) {
    const excess = rawCount - MAX_TABLE_ROWS;
    const rawLogIds = await collectIdsByRun("raw_logs", runId, "next", excess);
    if (rawLogIds.length > 0) {
      minerResultsRemoved += await deleteMinerResultsByRawLogIds(rawLogIds);
      rawLogsRemoved = await deleteByIds("raw_logs", rawLogIds);
    }
  }

  const minerCount = await countMinerResults(runId);
  if (minerCount > MAX_TABLE_ROWS) {
    const excess = minerCount - MAX_TABLE_ROWS;
    const resultIds = await collectIdsByRun(
      "miner_results",
      runId,
      "next",
      excess,
    );
    minerResultsRemoved += await deleteByIds("miner_results", resultIds);
  }

  return { rawLogsRemoved, minerResultsRemoved };
}

export async function getOrderedMinerResults(
  runId: string,
  minerUid?: number,
): Promise<MinerResultRecord[]> {
  const db = await openDb();
  const tx = db.transaction("miner_results", "readonly");
  const index = tx.objectStore("miner_results").index("by_run_id_id");
  const range = IDBKeyRange.bound(
    [runId, 0],
    [runId, Number.MAX_SAFE_INTEGER],
  );
  const records: MinerResultRecord[] = [];

  await new Promise<void>((resolve, reject) => {
    const request = index.openCursor(range, "prev");
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        const record = cursor.value as MinerResultRecord;
        if (minerUid === undefined || record.minerUid === minerUid) {
          records.push(record);
        }
        cursor.continue();
        return;
      }
      resolve();
    };
    request.onerror = () => reject(request.error);
  });

  await txDone(tx);

  return records.sort((a, b) => {
    const aTime = a.timestamp ?? a.createdAt;
    const bTime = b.timestamp ?? b.createdAt;
    if (aTime !== bTime) {
      return bTime.localeCompare(aTime);
    }
    return (b.id ?? 0) - (a.id ?? 0);
  });
}
