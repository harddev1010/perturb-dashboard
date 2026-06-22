import type { AppSettings } from "@/types";
import { normalizeRunId } from "@/lib/wandb/parse-run-path";
import { getOne, getAll, nowIso, runSql } from "./index";

export const DEFAULT_SETTINGS: AppSettings = {
  wandbRunId: "",
  pollIntervalSeconds: 60,
  fetchSize: 1024,
};

const KEY_MAP: Record<keyof AppSettings, string> = {
  wandbRunId: "wandb_run_id",
  pollIntervalSeconds: "poll_interval_seconds",
  fetchSize: "fetch_size",
};

function settingKeyToAppKey(key: string): keyof AppSettings | null {
  for (const [appKey, dbKey] of Object.entries(KEY_MAP) as [
    keyof AppSettings,
    string,
  ][]) {
    if (dbKey === key) return appKey;
  }
  return null;
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await getOne<{ value: string }>(
    "SELECT value FROM settings WHERE key = ?",
    [key],
  );
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await runSql(
    `INSERT INTO settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, nowIso()],
  );
}

export async function getAllSettings(): Promise<AppSettings> {
  const rows = await getAll<{ key: string; value: string }>(
    "SELECT key, value FROM settings",
  );

  const settings: AppSettings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    const appKey = settingKeyToAppKey(row.key);
    if (!appKey) continue;
    if (appKey === "pollIntervalSeconds" || appKey === "fetchSize") {
      const parsed = parseInt(row.value, 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        settings[appKey] = parsed;
      }
    } else {
      settings[appKey] = row.value;
    }
  }

  if (!settings.wandbRunId) {
    const legacyPath = rows.find((row) => row.key === "wandb_run_path")?.value;
    if (legacyPath) {
      settings.wandbRunId = normalizeRunId(legacyPath) ?? "";
    }
  }

  return settings;
}

export async function saveAppSettings(
  settings: Partial<AppSettings>,
): Promise<AppSettings> {
  const current = await getAllSettings();
  const merged: AppSettings = { ...current, ...settings };

  if (merged.wandbRunId) {
    merged.wandbRunId = normalizeRunId(merged.wandbRunId) ?? merged.wandbRunId.trim();
  }

  for (const [appKey, dbKey] of Object.entries(KEY_MAP) as [
    keyof AppSettings,
    string,
  ][]) {
    await setSetting(dbKey, String(merged[appKey]));
  }

  return merged;
}

export function initialSyncKey(runId: string): string {
  return `initial_sync_done:${runId}`;
}

export async function isInitialSyncDone(runId: string): Promise<boolean> {
  return (await getSetting(initialSyncKey(runId))) === "true";
}

export async function markInitialSyncDone(runId: string): Promise<void> {
  await setSetting(initialSyncKey(runId), "true");
}

export async function resetInitialSync(runId: string): Promise<void> {
  await setSetting(initialSyncKey(runId), "false");
}

export async function getLastSuccessfulFetchAt(): Promise<string | null> {
  return getSetting("last_successful_fetch_at");
}

export async function setLastSuccessfulFetchAt(iso: string): Promise<void> {
  await setSetting("last_successful_fetch_at", iso);
}

export async function getLastSyncError(): Promise<string | null> {
  return getSetting("last_sync_error");
}

export async function setLastSyncError(message: string | null): Promise<void> {
  if (message) {
    await setSetting("last_sync_error", message);
  } else {
    await runSql("DELETE FROM settings WHERE key = ?", ["last_sync_error"]);
  }
}
