export interface AppSettings {
  wandbRunId: string;
  pollIntervalSeconds: number;
  fetchSize: number;
}

export interface WandbFetchSettings {
  wandbRunId: string;
}

export interface ParsedRunPath {
  entity: string;
  project: string;
  runId: string;
}

export interface ParsedMinerLine {
  minerUid: number;
  status: number | null;
  score: number | null;
  responseTimeMs: number | null;
  processed: number | null;
  reason: string | null;
  norm: number | null;
  rmse: number | null;
  epsilon: number | null;
  ssim: number | null;
  psnrDb: number | null;
  linf: number | null;
}

export interface MinerRanking {
  rank: number;
  minerUid: number;
  avgScore: number;
  latestScore: number | null;
  avgRmse: number | null;
  avgNorm: number | null;
  avgResponseTimeMs: number | null;
  latestStatus: number | null;
  latestReason: string | null;
  resultCount: number;
  successCount: number;
  latestTimestamp: string | null;
}

export interface MinerResultRow {
  id: number;
  timestamp: string | null;
  status: number | null;
  score: number | null;
  norm: number | null;
  rmse: number | null;
  responseTimeMs: number | null;
  reason: string | null;
  createdAt: string;
}

export interface MinerDetailSummary {
  minerUid: number;
  avgScore: number;
  latestScore: number | null;
  avgRmse: number | null;
  avgNorm: number | null;
  successCount: number;
  totalCount: number;
}

export interface SyncResult {
  skipped?: boolean;
  runId?: string;
  fetchedLines?: number;
  overlapLines?: number;
  newLines?: number;
  insertedRaw?: number;
  parsedResults?: number;
  duplicatesSkipped?: number;
  rawLogsRemoved?: number;
  minerResultsRemoved?: number;
  errors?: string[];
  source?: string;
}

export interface RankingsResponse {
  runId: string | null;
  lastSuccessfulFetchAt: string | null;
  rawLogCount: number;
  minerResultCount: number;
  rankings: MinerRanking[];
  lastSyncError: string | null;
}
