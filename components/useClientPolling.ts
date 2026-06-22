"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AppSettings, SyncResult } from "@/types";
import { runClientSync } from "@/lib/client/sync";
import { getAppSettings } from "@/lib/client/settings-store";

interface UseClientPollingOptions {
  onAfterSync?: () => Promise<unknown>;
  enabled?: boolean;
}

export function useClientPolling(options: UseClientPollingOptions = {}) {
  const { onAfterSync, enabled = true } = options;
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const syncInFlight = useRef(false);
  const onAfterSyncRef = useRef(onAfterSync);
  onAfterSyncRef.current = onAfterSync;

  const runSyncCycle = useCallback(
    async (
      currentSettings?: AppSettings,
      syncOptions?: { lineLimit?: number },
    ) => {
      if (syncInFlight.current) {
        return;
      }

      syncInFlight.current = true;
      setSyncing(true);
      setError(null);

      try {
        const syncData = await runClientSync(
          currentSettings ?? getAppSettings(),
          syncOptions,
        );
        setLastSync(syncData);
        if (syncData.errors?.length) {
          setError(syncData.errors.join("; "));
        }
        await onAfterSyncRef.current?.();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sync failed");
        try {
          await onAfterSyncRef.current?.();
        } catch {
          // Keep prior data if refresh also fails.
        }
      } finally {
        syncInFlight.current = false;
        setSyncing(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!enabled) {
      setInitializing(false);
      return;
    }

    void (async () => {
      try {
        const loaded = getAppSettings();
        setSettings(loaded);
        try {
          await onAfterSyncRef.current?.();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Failed to load data");
        }
        await runSyncCycle(loaded);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Initialization failed");
      } finally {
        setInitializing(false);
      }
    })();
  }, [enabled, runSyncCycle]);

  useEffect(() => {
    if (!enabled || !settings) {
      return;
    }

    const intervalMs = settings.pollIntervalSeconds * 1000;
    const timer = window.setInterval(() => {
      void runSyncCycle(settings);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [enabled, runSyncCycle, settings]);

  const refreshNow = useCallback(async () => {
    await runSyncCycle(getAppSettings());
  }, [runSyncCycle]);

  const refreshSettings = useCallback(() => {
    setSettings(getAppSettings());
  }, []);

  return {
    settings,
    syncing,
    initializing,
    lastSync,
    error,
    runSyncCycle,
    refreshNow,
    refreshSettings,
    setError,
  };
}
