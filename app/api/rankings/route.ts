import { NextResponse } from "next/server";
import { getRankings } from "@/lib/db/rankings";
import {
  getAllSettings,
  getLastSuccessfulFetchAt,
  getLastSyncError,
} from "@/lib/db/settings";
import { deriveRunId } from "@/lib/wandb/parse-run-path";
import { getSyncCounts } from "@/lib/sync/run-sync";

export async function GET() {
  try {
    const settings = await getAllSettings();
    const runId = deriveRunId(settings);
    const counts = await getSyncCounts(runId);

    return NextResponse.json({
      runId,
      lastSuccessfulFetchAt: await getLastSuccessfulFetchAt(),
      rawLogCount: counts.rawLogCount,
      minerResultCount: counts.minerResultCount,
      rankings: runId ? await getRankings(runId) : [],
      lastSyncError: await getLastSyncError(),
      pollIntervalSeconds: settings.pollIntervalSeconds,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load rankings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
