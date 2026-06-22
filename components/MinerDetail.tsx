"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { MinerDetailSummary, MinerResultRow } from "@/types";
import {
  formatLogTimeOnly,
  formatMetric,
  formatNormK,
  formatOptionalInt,
} from "@/lib/format";
import { detailTableColumns } from "@/components/tableColumns";
import { getMinerDetail } from "@/lib/client/rankings";
import { runClientHardSync } from "@/lib/client/sync";
import { getAppSettings } from "@/lib/client/settings-store";
import { deriveRunId } from "@/lib/wandb/parse-run-path";

interface MinerDetailProps {
  minerUid: number;
}

function ResultCards({ results }: { results: MinerResultRow[] }) {
  return (
    <ul className="space-y-3 md:hidden">
      {results.map((row) => (
        <li
          key={row.id}
          className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-sm">
              {formatLogTimeOnly(row.timestamp ?? row.createdAt)}
            </span>
            <span className="font-mono text-sm text-emerald-700 dark:text-emerald-300">
              {formatMetric(row.score)}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
            <div>
              <dt className="text-zinc-500">K</dt>
              <dd className="font-mono">{formatNormK(row.norm)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">RMSE</dt>
              <dd className="font-mono">{formatMetric(row.rmse)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Response (ms)</dt>
              <dd className="font-mono">{formatOptionalInt(row.responseTimeMs)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Reason</dt>
              <dd>{row.reason ?? "—"}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

export function MinerDetail({ minerUid }: MinerDetailProps) {
  const [runId, setRunId] = useState<string | null>(null);
  const [summary, setSummary] = useState<MinerDetailSummary | null>(null);
  const [results, setResults] = useState<MinerResultRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const loadDetail = useCallback(async () => {
    const configuredRunId = deriveRunId(getAppSettings());
    if (!configuredRunId) {
      throw new Error("Configure a W&B run ID on the dashboard first.");
    }

    const data = await getMinerDetail(configuredRunId, minerUid);
    setRunId(configuredRunId);
    setSummary(data.summary);
    setResults(data.results);
    return configuredRunId;
  }, [minerUid]);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadDetail();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load miner");
      } finally {
        setLoading(false);
      }
    })();
  }, [loadDetail]);

  async function handleHardSync() {
    setSyncing(true);
    setSyncError(null);
    try {
      const result = await runClientHardSync();
      if (result.errors?.length) {
        setSyncError(result.errors.join("; "));
      }
      await loadDetail();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
      <div className="mb-4 sm:mb-6">
        <Link href="/" className="text-sm text-blue-600 hover:underline dark:text-blue-400">
          ← Back to dashboard
        </Link>
      </div>

      <header className="mb-4 sm:mb-6">
        <h1 className="text-xl font-bold sm:text-2xl">Miner {minerUid}</h1>
        <p className="mt-1 break-all text-sm text-zinc-500">Run: {runId ?? "—"}</p>
      </header>

      {loading ? <p className="text-sm text-zinc-500">Loading...</p> : null}
      {error ? (
        <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      {summary ? (
        <section className="mb-4 grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm sm:mb-6 sm:grid-cols-3 sm:p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <div className="text-zinc-500">Avg score (latest 50)</div>
            <div className="font-mono text-sm sm:text-base">{formatMetric(summary.avgScore)}</div>
          </div>
          <div>
            <div className="text-zinc-500">Latest score</div>
            <div className="font-mono text-sm sm:text-base">{formatMetric(summary.latestScore)}</div>
          </div>
          <div>
            <div className="text-zinc-500">Avg RMSE (latest 50)</div>
            <div className="font-mono text-sm sm:text-base">{formatMetric(summary.avgRmse)}</div>
          </div>
          <div>
            <div className="text-zinc-500">Avg K (latest 50)</div>
            <div className="font-mono text-sm sm:text-base">{formatNormK(summary.avgNorm)}</div>
          </div>
          <div>
            <div className="text-zinc-500">Success count</div>
            <div>{summary.successCount}</div>
          </div>
          <div>
            <div className="text-zinc-500">Total count</div>
            <div>{summary.totalCount}</div>
          </div>
        </section>
      ) : null}

      {results.length > 0 ? (
        <section className="rounded-lg border border-zinc-200 bg-white p-3 shadow-sm sm:p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold">Latest 50 Results</h2>
            <button
              type="button"
              onClick={() => void handleHardSync()}
              disabled={syncing || loading}
              className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            >
              {syncing ? "Syncing..." : "Sync"}
            </button>
          </div>

          {syncError ? (
            <p className="mb-3 rounded border border-red-200 bg-red-50 p-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {syncError}
            </p>
          ) : null}

          <ResultCards results={results} />

          <div className="hidden overflow-x-auto rounded-md border border-zinc-200 p-1 md:block dark:border-zinc-800">
            <table className="min-w-full border-separate border-spacing-0 text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className={detailTableColumns.meta}>Time</th>
                  <th className={detailTableColumns.score}>Score</th>
                  <th className={detailTableColumns.quality}>K</th>
                  <th className={detailTableColumns.quality}>RMSE</th>
                  <th className={detailTableColumns.timing}>Response (ms)</th>
                  <th className={detailTableColumns.meta}>Reason</th>
                </tr>
              </thead>
              <tbody>
                {results.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-zinc-100 last:border-b-0 dark:border-zinc-900"
                  >
                    <td className={detailTableColumns.metaCell}>
                      {formatLogTimeOnly(row.timestamp ?? row.createdAt)}
                    </td>
                    <td className={detailTableColumns.scoreCell}>{formatMetric(row.score)}</td>
                    <td className={detailTableColumns.qualityCell}>{formatNormK(row.norm)}</td>
                    <td className={detailTableColumns.qualityCell}>{formatMetric(row.rmse)}</td>
                    <td className={detailTableColumns.timingCell}>
                      {formatOptionalInt(row.responseTimeMs)}
                    </td>
                    <td className={detailTableColumns.metaCell}>{row.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </main>
  );
}
