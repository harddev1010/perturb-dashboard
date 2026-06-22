"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AppSettings, RankingsResponse, SyncResult } from "@/types";
import { buildRankingsResponse } from "@/lib/client/rankings";
import { runClientSync } from "@/lib/client/sync";
import {
  deriveRunId,
} from "@/lib/wandb/parse-run-path";
import {
  getAppSettings,
  resetInitialSync,
  saveAppSettings,
} from "@/lib/client/settings-store";

interface UsePollingSyncResult {
  settings: AppSettings | null;
  rankings: RankingsResponse | null;
  syncing: boolean;
  polling: boolean;
  lastSync: SyncResult | null;
  error: string | null;
  saveSettings: (next: Partial<AppSettings>) => Promise<void>;
  refreshNow: () => Promise<void>;
}

export function usePollingSync(): UsePollingSyncResult {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [rankings, setRankings] = useState<RankingsResponse | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [polling, setPolling] = useState(true);
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const syncInFlight = useRef(false);

  const loadRankings = useCallback(async () => {
    const data = await buildRankingsResponse();
    setRankings(data);
    return data;
  }, []);

  const runSyncCycle = useCallback(async (currentSettings?: AppSettings) => {
    if (syncInFlight.current) return;
    syncInFlight.current = true;
    setSyncing(true);
    setError(null);

    try {
      const syncData = await runClientSync(currentSettings ?? getAppSettings());
      setLastSync(syncData);
      await loadRankings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed");
      try {
        await loadRankings();
      } catch {
        // Keep prior rankings if refresh also fails.
      }
    } finally {
      syncInFlight.current = false;
      setSyncing(false);
    }
  }, [loadRankings]);

  useEffect(() => {
    void (async () => {
      try {
        const loaded = getAppSettings();
        setSettings(loaded);
        await loadRankings();
        await runSyncCycle(loaded);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Initialization failed");
      }
    })();
  }, [loadRankings, runSyncCycle]);

  useEffect(() => {
    const intervalMs = (settings?.pollIntervalSeconds ?? 60) * 1000;
    if (!polling || !settings) return;

    const timer = window.setInterval(() => {
      void runSyncCycle(settings);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [polling, runSyncCycle, settings]);

  const saveSettings = useCallback(
    async (next: Partial<AppSettings>) => {
      const previous = getAppSettings();
      const saved = saveAppSettings(next);
      const previousRunId = deriveRunId(previous);
      const newRunId = deriveRunId(saved);

      if (newRunId && newRunId !== previousRunId) {
        resetInitialSync(newRunId);
      }

      setSettings(saved);
      await runSyncCycle(saved);
    },
    [runSyncCycle],
  );

  const refreshNow = useCallback(async () => {
    await runSyncCycle(getAppSettings());
  }, [runSyncCycle]);

  return {
    settings,
    rankings,
    syncing,
    polling,
    lastSync,
    error,
    saveSettings,
    refreshNow,
  };
}
