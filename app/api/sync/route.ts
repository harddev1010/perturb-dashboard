import { NextResponse } from "next/server";
import { fetchWandbLogs } from "@/lib/wandb/fetch-logs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      wandbRunId?: string;
      lineLimit?: number;
    };

    const wandbRunId = body.wandbRunId?.trim() ?? "";
    const lineLimit = Math.max(1, Number(body.lineLimit) || 1024);

    if (!wandbRunId) {
      return NextResponse.json(
        { entries: [], source: "", error: "Configure a W&B run ID before syncing." },
        { status: 400 },
      );
    }

    const result = await fetchWandbLogs({ wandbRunId }, lineLimit);

    return NextResponse.json({
      entries: result.entries,
      source: result.source,
      error: result.error,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
