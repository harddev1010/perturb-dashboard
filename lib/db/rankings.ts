import type {
  MinerDetailSummary,
  MinerRanking,
  MinerResultRow,
} from "@/types";
import { getAll } from "./index";

const WINDOW_SIZE = 50;
const TOP_RANKINGS = 30;

interface MinerResultRecord {
  id: number;
  miner_uid: number;
  timestamp: string | null;
  status: number | null;
  score: number | null;
  norm: number | null;
  rmse: number | null;
  response_time_ms: number | null;
  reason: string | null;
  created_at: string;
}

function average(values: Array<number | null | undefined>): number | null {
  const nums = values.filter(
    (value): value is number =>
      value !== null && value !== undefined && !Number.isNaN(value),
  );
  if (nums.length === 0) return null;
  return nums.reduce((sum, value) => sum + value, 0) / nums.length;
}

async function fetchOrderedResults(
  runId: string,
  minerUid?: number,
): Promise<MinerResultRecord[]> {
  if (minerUid !== undefined) {
    return getAll<MinerResultRecord>(
      `SELECT id, miner_uid, timestamp, status, score, norm, rmse, response_time_ms, reason, created_at
       FROM miner_results
       WHERE run_id = ? AND miner_uid = ?
       ORDER BY COALESCE(timestamp, created_at) DESC, id DESC`,
      [runId, minerUid],
    );
  }

  return getAll<MinerResultRecord>(
    `SELECT id, miner_uid, timestamp, status, score, norm, rmse, response_time_ms, reason, created_at
     FROM miner_results
     WHERE run_id = ?
     ORDER BY COALESCE(timestamp, created_at) DESC, id DESC`,
    [runId],
  );
}

function buildMinerWindow(records: MinerResultRecord[]): MinerResultRecord[] {
  return records.slice(0, WINDOW_SIZE);
}

function computeRankingFromWindow(
  minerUid: number,
  window: MinerResultRecord[],
): Omit<MinerRanking, "rank"> {
  const scores = window
    .map((r) => r.score)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgScore =
    scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const latest = window[0];
  const successCount = window.filter((r) => (r.score ?? 0) > 0).length;

  return {
    minerUid,
    avgScore,
    latestScore: latest?.score ?? null,
    avgRmse: average(window.map((r) => r.rmse)),
    avgNorm: average(window.map((r) => r.norm)),
    avgResponseTimeMs: average(window.map((r) => r.response_time_ms)),
    latestStatus: latest?.status ?? null,
    latestReason: latest?.reason ?? null,
    resultCount: window.length,
    successCount,
    latestTimestamp: latest?.timestamp ?? latest?.created_at ?? null,
  };
}

export async function getRankings(runId: string): Promise<MinerRanking[]> {
  const all = await fetchOrderedResults(runId);
  const byUid = new Map<number, MinerResultRecord[]>();

  for (const row of all) {
    const list = byUid.get(row.miner_uid) ?? [];
    if (list.length < WINDOW_SIZE) {
      list.push(row);
      byUid.set(row.miner_uid, list);
    }
  }

  return Array.from(byUid.entries())
    .map(([uid, window]) => computeRankingFromWindow(uid, window))
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, TOP_RANKINGS)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function getMinerDetail(
  runId: string,
  minerUid: number,
): Promise<{ summary: MinerDetailSummary; results: MinerResultRow[] }> {
  const records = buildMinerWindow(await fetchOrderedResults(runId, minerUid));
  const ranking = computeRankingFromWindow(minerUid, records);

  return {
    summary: {
      minerUid,
      avgScore: ranking.avgScore,
      latestScore: ranking.latestScore,
      avgRmse: ranking.avgRmse,
      avgNorm: ranking.avgNorm,
      successCount: ranking.successCount,
      totalCount: ranking.resultCount,
    },
    results: records.map((r) => ({
      id: r.id,
      timestamp: r.timestamp ?? r.created_at,
      status: r.status,
      score: r.score,
      norm: r.norm,
      rmse: r.rmse,
      responseTimeMs: r.response_time_ms,
      reason: r.reason,
      createdAt: r.created_at,
    })),
  };
}
