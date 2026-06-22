"use client";

import Link from "next/link";
import type { MinerRanking } from "@/types";
import { formatMetric, formatOptionalInt } from "@/lib/format";
import { tableColumns } from "@/components/tableColumns";

interface RankingsTableProps {
  rankings: MinerRanking[];
}

export function RankingsTable({ rankings }: RankingsTableProps) {
  if (rankings.length === 0) {
    return (
      <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <h2 className="mb-2 text-lg font-semibold">Miner Rankings</h2>
        <p className="text-sm text-zinc-500">
          No parsed miner results yet. Configure a run and sync logs.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="mb-3 text-lg font-semibold">Top 30 Miner Rankings</h2>
      <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-zinc-200 text-left dark:border-zinc-800">
              <th className={tableColumns.meta}>Rank</th>
              <th className={tableColumns.meta}>UID</th>
              <th className={tableColumns.score}>Avg Score (50)</th>
              <th className={tableColumns.score}>Latest Score</th>
              <th className={tableColumns.quality}>Avg RMSE</th>
              <th className={tableColumns.quality}>Avg Norm</th>
              <th className={tableColumns.timing}>Avg Response (ms)</th>
              <th className={tableColumns.status}>Count</th>
              <th className={tableColumns.meta}>Details</th>
            </tr>
          </thead>
          <tbody>
            {rankings.map((row) => (
              <tr
                key={row.minerUid}
                className="border-b border-zinc-100 last:border-b-0 dark:border-zinc-900"
              >
                <td className={tableColumns.metaCell}>{row.rank}</td>
                <td className={tableColumns.metaCell}>{row.minerUid}</td>
                <td className={tableColumns.scoreCell}>{formatMetric(row.avgScore)}</td>
                <td className={tableColumns.scoreCell}>{formatMetric(row.latestScore)}</td>
                <td className={tableColumns.qualityCell}>{formatMetric(row.avgRmse)}</td>
                <td className={tableColumns.qualityCell}>{formatMetric(row.avgNorm)}</td>
                <td className={tableColumns.timingCell}>
                  {formatOptionalInt(row.avgResponseTimeMs)}
                </td>
                <td className={tableColumns.statusCell}>{row.resultCount}</td>
                <td className={tableColumns.metaCell}>
                  <Link
                    href={`/miner/${row.minerUid}`}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Details
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
