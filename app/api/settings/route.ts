import { NextResponse } from "next/server";
import {
  getAllSettings,
  getLastSuccessfulFetchAt,
  getLastSyncError,
  resetInitialSync,
  saveAppSettings,
} from "@/lib/db/settings";
import { deriveRunId } from "@/lib/wandb/parse-run-path";

export async function GET() {
  try {
    const settings = await getAllSettings();
    const runId = deriveRunId(settings);
    return NextResponse.json({
      settings,
      runId,
      lastSuccessfulFetchAt: await getLastSuccessfulFetchAt(),
      lastSyncError: await getLastSyncError(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<{
      wandbRunId: string;
      pollIntervalSeconds: number;
      fetchSize: number;
    }>;

    const previous = await getAllSettings();
    const settings = await saveAppSettings(body);
    const previousRunId = deriveRunId(previous);
    const newRunId = deriveRunId(settings);

    if (newRunId && newRunId !== previousRunId) {
      await resetInitialSync(newRunId);
    }

    return NextResponse.json({
      settings,
      runId: newRunId,
      lastSuccessfulFetchAt: await getLastSuccessfulFetchAt(),
      lastSyncError: await getLastSyncError(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
