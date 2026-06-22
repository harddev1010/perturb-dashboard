import { NextResponse } from "next/server";
import { getMinerDetail } from "@/lib/db/rankings";
import { getAllSettings } from "@/lib/db/settings";
import { deriveRunId } from "@/lib/wandb/parse-run-path";

export async function GET(
  _request: Request,
  context: { params: Promise<{ miner_uid: string }> },
) {
  try {
    const { miner_uid: minerUidParam } = await context.params;
    const minerUid = parseInt(minerUidParam, 10);
    if (Number.isNaN(minerUid)) {
      return NextResponse.json({ error: "Invalid miner UID" }, { status: 400 });
    }

    const settings = await getAllSettings();
    const runId = deriveRunId(settings);
    if (!runId) {
      return NextResponse.json(
        { error: "No run configured" },
        { status: 400 },
      );
    }

    const detail = await getMinerDetail(runId, minerUid);
    return NextResponse.json({ runId, ...detail });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load miner";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
