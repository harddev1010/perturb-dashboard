"use client";

import { SettingsPanel } from "@/components/SettingsPanel";
import { RankingsTable } from "@/components/RankingsTable";
import { StatusBar } from "@/components/StatusBar";
import { usePollingSync } from "@/components/usePollingSync";

export function Dashboard() {
  const {
    settings,
    rankings,
    syncing,
    polling,
    lastSync,
    error,
    saveSettings,
    refreshNow,
  } = usePollingSync();

  if (!settings) {
    return (
      <main className="mx-auto max-w-7xl p-6">
        <p className="text-sm text-zinc-500">Loading dashboard...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-bold">Perturb Validator Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Analyze Perturb validator W&B log output with live polling and miner rankings.
        </p>
      </header>

      <SettingsPanel
        settings={settings}
        saving={syncing}
        onSave={saveSettings}
      />

      <StatusBar
        rankings={rankings}
        syncing={syncing}
        polling={polling}
        lastSync={lastSync}
        error={error}
        onRefresh={() => void refreshNow()}
      />

      <RankingsTable rankings={rankings?.rankings ?? []} />
    </main>
  );
}
