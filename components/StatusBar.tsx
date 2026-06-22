"use client";

import type { RankingsResponse, SyncResult } from "@/types";

interface StatusBarProps {
  rankings: RankingsResponse | null;
  syncing: boolean;
  polling: boolean;
  lastSync: SyncResult | null;
  error: string | null;
  onRefresh: () => void;
}

export function StatusBar({
  rankings,
  syncing,
  polling,
  lastSync,
  error,
  onRefresh,
}: StatusBarProps) {
  const statusText = syncing
    ? "Syncing..."
    : lastSync?.skipped
      ? "Idle (sync skipped — already running)"
      : polling
        ? "Polling active"
        : "Polling paused";

  return (
    <section className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Status</h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={syncing}
          className="rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-white disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Refresh now
        </button>
      </div>

      <dl className="grid gap-2 text-sm md:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-zinc-500">Run ID</dt>
          <dd className="font-mono">{rankings?.runId ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Last successful fetch</dt>
          <dd>{rankings?.lastSuccessfulFetchAt ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Polling</dt>
          <dd>{statusText}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Raw logs stored</dt>
          <dd>{rankings?.rawLogCount ?? 0}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Parsed miner results</dt>
          <dd>{rankings?.minerResultCount ?? 0}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Last sync fetched lines</dt>
          <dd>{lastSync?.fetchedLines ?? "—"}</dd>
        </div>
      </dl>

      {(error || rankings?.lastSyncError || lastSync?.errors?.length) && (
        <div className="mt-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error ?? rankings?.lastSyncError}
          {lastSync?.errors?.map((entry) => (
            <div key={entry}>{entry}</div>
          ))}
        </div>
      )}
    </section>
  );
}
