import path from "path";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import {
  loadDatabaseFile,
  requirePersistentStorage,
  saveDatabaseFile,
  storageBackendLabel,
} from "./storage";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS raw_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  timestamp TEXT,
  raw_log TEXT NOT NULL,
  raw_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(run_id, timestamp, raw_log),
  UNIQUE(run_id, raw_hash)
);

CREATE TABLE IF NOT EXISTS miner_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  raw_log_id INTEGER NOT NULL,
  timestamp TEXT,
  miner_uid INTEGER NOT NULL,
  status INTEGER,
  score REAL,
  response_time_ms INTEGER,
  processed INTEGER,
  reason TEXT,
  norm REAL,
  rmse REAL,
  epsilon REAL,
  ssim REAL,
  psnr_db REAL,
  linf REAL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(raw_log_id) REFERENCES raw_logs(id),
  UNIQUE(raw_log_id)
);

CREATE INDEX IF NOT EXISTS idx_raw_logs_run_id ON raw_logs(run_id);
CREATE INDEX IF NOT EXISTS idx_miner_results_run_uid ON miner_results(run_id, miner_uid);
CREATE INDEX IF NOT EXISTS idx_miner_results_run_ts ON miner_results(run_id, timestamp, id);
`;

let db: Database | null = null;
let initPromise: Promise<Database> | null = null;
let persistPromise: Promise<void> = Promise.resolve();

export function getDbPath(): string {
  return storageBackendLabel();
}

function wasmPath(file: string): string {
  return path.join(process.cwd(), "node_modules", "sql.js", "dist", file);
}

async function persistDb(): Promise<void> {
  if (!db) return;

  persistPromise = persistPromise.then(async () => {
    const data = db!.export();
    await saveDatabaseFile(data);
  });

  await persistPromise;
}

async function initDatabase(): Promise<Database> {
  requirePersistentStorage();

  const SQL = await initSqlJs({ locateFile: wasmPath });
  const existing = await loadDatabaseFile();

  db = existing ? new SQL.Database(existing) : new SQL.Database();
  db.run(SCHEMA);
  await persistDb();
  return db;
}

export async function getDb(): Promise<Database> {
  if (db) return db;
  if (!initPromise) initPromise = initDatabase();
  return initPromise;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export async function runSql(
  sql: string,
  params: SqlValue[] = [],
  options?: { persist?: boolean },
): Promise<number> {
  const database = await getDb();
  database.run(sql, params);
  if (options?.persist !== false) {
    await persistDb();
  }
  return database.getRowsModified();
}

export async function getOne<T>(
  sql: string,
  params: SqlValue[] = [],
): Promise<T | undefined> {
  const database = await getDb();
  const stmt = database.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject() as T;
    stmt.free();
    return row;
  }
  stmt.free();
  return undefined;
}

export async function getAll<T>(
  sql: string,
  params: SqlValue[] = [],
): Promise<T[]> {
  const database = await getDb();
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export async function lastInsertRowId(): Promise<number> {
  const row = await getOne<{ id: number }>("SELECT last_insert_rowid() AS id");
  return Number(row?.id ?? 0);
}

export async function withTransaction<T>(
  fn: () => Promise<T>,
): Promise<T> {
  const database = await getDb();
  database.run("BEGIN");
  try {
    const result = await fn();
    database.run("COMMIT");
    await persistDb();
    return result;
  } catch (error) {
    database.run("ROLLBACK");
    throw error;
  }
}
