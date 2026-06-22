"use client";

import { useCallback, useState } from "react";
import type { AppSettings, RankingsResponse, SyncResult } from "@/types";
import { buildRankingsResponse } from "@/lib/client/rankings";
import { deriveRunId } from "@/lib/wandb/parse-run-path";
import {
  getAppSettings,
  resetInitialSync,
  saveAppSettings,
} from "@/lib/client/settings-store";
import { useClientPolling } from "@/components/useClientPolling";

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
  const [rankings, setRankings] = useState<RankingsResponse | null>(null);
  const [polling] = useState(true);

  const loadRankings = useCallback(async () => {
    const data = await buildRankingsResponse();
    setRankings(data);
    return data;
  }, []);

  const { settings, syncing, lastSync, error, runSyncCycle, refreshNow, refreshSettings } =
    useClientPolling({ onAfterSync: loadRankings });

  const saveSettings = useCallback(
    async (next: Partial<AppSettings>) => {
      const previous = getAppSettings();
      const saved = saveAppSettings(next);
      const previousRunId = deriveRunId(previous);
      const newRunId = deriveRunId(saved);

      if (newRunId && newRunId !== previousRunId) {
        resetInitialSync(newRunId);
      }

      refreshSettings();
      await runSyncCycle(saved);
    },
    [runSyncCycle, refreshSettings],
  );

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
