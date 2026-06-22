"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AppSettings, RankingsResponse, SyncResult } from "@/types";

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
    const response = await fetch("/api/rankings", { cache: "no-store" });
    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      throw new Error(body.error ?? "Failed to load rankings");
    }
    const data = (await response.json()) as RankingsResponse;
    setRankings(data);
    return data;
  }, []);

  const runSyncCycle = useCallback(async () => {
    if (syncInFlight.current) return;
    syncInFlight.current = true;
    setSyncing(true);
    setError(null);

    try {
      const syncResponse = await fetch("/api/sync", { method: "POST" });
      if (!syncResponse.ok) {
        const body = (await syncResponse.json()) as { error?: string };
        throw new Error(body.error ?? "Sync failed");
      }
      const syncData = (await syncResponse.json()) as SyncResult;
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

  const loadSettings = useCallback(async () => {
    const response = await fetch("/api/settings", { cache: "no-store" });
    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      throw new Error(body.error ?? "Failed to load settings");
    }
    const data = (await response.json()) as {
      settings: AppSettings;
    };
    setSettings(data.settings);
    return data.settings;
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await loadSettings();
        await runSyncCycle();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Initialization failed");
      }
    })();
  }, [loadSettings, runSyncCycle]);

  useEffect(() => {
    const intervalMs = (settings?.pollIntervalSeconds ?? 60) * 1000;
    if (!polling) return;

    const timer = window.setInterval(() => {
      void runSyncCycle();
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [polling, runSyncCycle, settings?.pollIntervalSeconds]);

  const saveSettings = useCallback(
    async (next: Partial<AppSettings>) => {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to save settings");
      }
      const data = (await response.json()) as { settings: AppSettings };
      setSettings(data.settings);
      await runSyncCycle();
    },
    [runSyncCycle],
  );

  const refreshNow = useCallback(async () => {
    await runSyncCycle();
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
