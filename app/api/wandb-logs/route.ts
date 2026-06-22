import { NextResponse } from "next/server";
import {
  fetchConsoleLogLines,
  fetchRunLogMeta,
} from "@/lib/wandb/graphql";
import {
  toParsedRunPath,
  WANDB_ENTITY,
  WANDB_PROJECT,
} from "@/lib/wandb/parse-run-path";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const runIdParam = url.searchParams.get("runId")?.trim() ?? "";
    const parsed = toParsedRunPath(runIdParam);

    if (!parsed) {
      return NextResponse.json(
        { error: "Pass ?runId=hryreiq5 to preview W&B console logs." },
        { status: 400 },
      );
    }

    const previewLines = Math.min(
      parseInt(url.searchParams.get("preview") ?? "5", 10) || 5,
      50,
    );

    const meta = await fetchRunLogMeta(parsed);
    const preview = await fetchConsoleLogLines(parsed, previewLines);

    return NextResponse.json({
      entity: WANDB_ENTITY,
      project: WANDB_PROJECT,
      runId: parsed.runId,
      meta,
      previewEntries: preview.entries,
      previewCount: preview.fetchedLines,
      source: "graphql:logLines",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to query W&B";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
