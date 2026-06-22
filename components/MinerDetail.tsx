"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MinerDetailSummary, MinerResultRow } from "@/types";
import { formatLogTime, formatMetric, formatOptionalInt } from "@/lib/format";
import { detailTableColumns } from "@/components/tableColumns";

interface MinerDetailProps {
  minerUid: number;
}

export function MinerDetail({ minerUid }: MinerDetailProps) {
  const [runId, setRunId] = useState<string | null>(null);
  const [summary, setSummary] = useState<MinerDetailSummary | null>(null);
  const [results, setResults] = useState<MinerResultRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/miner/${minerUid}`, {
          cache: "no-store",
        });
        if (!response.ok) {
          const body = (await response.json()) as { error?: string };
          throw new Error(body.error ?? "Failed to load miner");
        }
        const data = (await response.json()) as {
          runId: string;
          summary: MinerDetailSummary;
          results: MinerResultRow[];
        };
        setRunId(data.runId);
        setSummary(data.summary);
        setResults(data.results);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load miner");
      } finally {
        setLoading(false);
      }
    })();
  }, [minerUid]);

  return (
    <main className="mx-auto max-w-7xl p-6">
      <div className="mb-6">
        <Link href="/" className="text-sm text-blue-600 hover:underline dark:text-blue-400">
          ← Back to dashboard
        </Link>
      </div>

      <header className="mb-6">
        <h1 className="text-2xl font-bold">Miner {minerUid}</h1>
        <p className="mt-1 text-sm text-zinc-500">Run: {runId ?? "—"}</p>
      </header>

      {loading ? <p className="text-sm text-zinc-500">Loading...</p> : null}
      {error ? (
        <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      {summary ? (
        <section className="mb-6 grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm md:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <div className="text-zinc-500">Avg score (latest 50)</div>
            <div className="font-mono text-base">{formatMetric(summary.avgScore)}</div>
          </div>
          <div>
            <div className="text-zinc-500">Latest score</div>
            <div className="font-mono text-base">{formatMetric(summary.latestScore)}</div>
          </div>
          <div>
            <div className="text-zinc-500">Avg RMSE (latest 50)</div>
            <div className="font-mono text-base">{formatMetric(summary.avgRmse)}</div>
          </div>
          <div>
            <div className="text-zinc-500">Avg norm (latest 50)</div>
            <div className="font-mono text-base">{formatMetric(summary.avgNorm)}</div>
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
        <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <h2 className="mb-3 text-base font-semibold">Latest 50 Results</h2>
          <div className="overflow-x-auto rounded-md border border-zinc-200 p-1 dark:border-zinc-800">
            <table className="min-w-full border-separate border-spacing-0 text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className={detailTableColumns.meta}>Time</th>
                  <th className={detailTableColumns.status}>Status</th>
                  <th className={detailTableColumns.score}>Score</th>
                  <th className={detailTableColumns.quality}>Norm</th>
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
                      {formatLogTime(row.timestamp ?? row.createdAt)}
                    </td>
                    <td className={detailTableColumns.statusCell}>
                      {formatOptionalInt(row.status)}
                    </td>
                    <td className={detailTableColumns.scoreCell}>{formatMetric(row.score)}</td>
                    <td className={detailTableColumns.qualityCell}>{formatMetric(row.norm)}</td>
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
