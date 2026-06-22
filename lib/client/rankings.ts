import type {
  MinerDetailSummary,
  MinerRanking,
  MinerResultRow,
  RankingsResponse,
} from "@/types";
import { deriveRunId } from "@/lib/wandb/parse-run-path";
import { getOrderedMinerResults, countMinerResults, countRawLogs } from "./log-db";
import { getAppSettings, loadClientMeta } from "./settings-store";

const WINDOW_SIZE = 50;
const TOP_RANKINGS = 30;

function average(values: Array<number | null | undefined>): number | null {
  const nums = values.filter(
    (value): value is number =>
      value !== null && value !== undefined && !Number.isNaN(value),
  );
  if (nums.length === 0) return null;
  return nums.reduce((sum, value) => sum + value, 0) / nums.length;
}

function computeRankingFromWindow(
  minerUid: number,
  window: Awaited<ReturnType<typeof getOrderedMinerResults>>,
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
    avgResponseTimeMs: average(window.map((r) => r.responseTimeMs)),
    latestStatus: latest?.status ?? null,
    latestReason: latest?.reason ?? null,
    resultCount: window.length,
    successCount,
    latestTimestamp: latest?.timestamp ?? latest?.createdAt ?? null,
  };
}

export async function getRankings(runId: string): Promise<MinerRanking[]> {
  const all = await getOrderedMinerResults(runId);
  const byUid = new Map<number, typeof all>();

  for (const row of all) {
    const list = byUid.get(row.minerUid) ?? [];
    if (list.length < WINDOW_SIZE) {
      list.push(row);
      byUid.set(row.minerUid, list);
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
  const records = (await getOrderedMinerResults(runId, minerUid)).slice(
    0,
    WINDOW_SIZE,
  );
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
      id: r.id ?? 0,
      timestamp: r.timestamp ?? r.createdAt,
      status: r.status,
      score: r.score,
      norm: r.norm,
      rmse: r.rmse,
      responseTimeMs: r.responseTimeMs,
      reason: r.reason,
      createdAt: r.createdAt,
    })),
  };
}

export async function buildRankingsResponse(): Promise<RankingsResponse> {
  const settings = getAppSettings();
  const meta = loadClientMeta();
  const runId = deriveRunId(settings);

  return {
    runId,
    lastSuccessfulFetchAt: meta.lastSuccessfulFetchAt,
    rawLogCount: runId ? await countRawLogs(runId) : 0,
    minerResultCount: runId ? await countMinerResults(runId) : 0,
    rankings: runId ? await getRankings(runId) : [],
    lastSyncError: meta.lastSyncError,
  };
}
