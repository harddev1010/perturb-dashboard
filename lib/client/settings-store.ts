import type { AppSettings } from "@/types";
import { normalizeRunId } from "@/lib/wandb/parse-run-path";

export const DEFAULT_SETTINGS: AppSettings = {
  wandbRunId: "",
  pollIntervalSeconds: 60,
  fetchSize: 1024,
};

const STORAGE_KEY = "perturb-score-viewer:v1";

export interface ClientMeta {
  settings: AppSettings;
  lastSuccessfulFetchAt: string | null;
  lastSyncError: string | null;
  initialSyncDoneByRun: Record<string, boolean>;
}

function defaultMeta(): ClientMeta {
  return {
    settings: { ...DEFAULT_SETTINGS },
    lastSuccessfulFetchAt: null,
    lastSyncError: null,
    initialSyncDoneByRun: {},
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

export function loadClientMeta(): ClientMeta {
  if (!isBrowser()) {
    return defaultMeta();
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaultMeta();
    }

    const parsed = JSON.parse(raw) as Partial<ClientMeta>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      lastSuccessfulFetchAt: parsed.lastSuccessfulFetchAt ?? null,
      lastSyncError: parsed.lastSyncError ?? null,
      initialSyncDoneByRun: parsed.initialSyncDoneByRun ?? {},
    };
  } catch {
    return defaultMeta();
  }
}

export function saveClientMeta(update: Partial<ClientMeta>): ClientMeta {
  const current = loadClientMeta();
  const next: ClientMeta = {
    ...current,
    ...update,
    settings: { ...current.settings, ...(update.settings ?? {}) },
    initialSyncDoneByRun: {
      ...current.initialSyncDoneByRun,
      ...(update.initialSyncDoneByRun ?? {}),
    },
  };

  if (isBrowser()) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  return next;
}

export function getAppSettings(): AppSettings {
  return loadClientMeta().settings;
}

export function saveAppSettings(partial: Partial<AppSettings>): AppSettings {
  const current = getAppSettings();
  const merged: AppSettings = { ...current, ...partial };

  if (merged.wandbRunId) {
    merged.wandbRunId =
      normalizeRunId(merged.wandbRunId) ?? merged.wandbRunId.trim();
  }

  saveClientMeta({ settings: merged });
  return merged;
}

export function isInitialSyncDone(runId: string): boolean {
  return loadClientMeta().initialSyncDoneByRun[runId] === true;
}

export function markInitialSyncDone(runId: string): void {
  saveClientMeta({
    initialSyncDoneByRun: { [runId]: true },
  });
}

export function resetInitialSync(runId: string): void {
  saveClientMeta({
    initialSyncDoneByRun: { [runId]: false },
  });
}

export function setLastSuccessfulFetchAt(iso: string): void {
  saveClientMeta({ lastSuccessfulFetchAt: iso });
}

export function setLastSyncError(message: string | null): void {
  saveClientMeta({ lastSyncError: message });
}
