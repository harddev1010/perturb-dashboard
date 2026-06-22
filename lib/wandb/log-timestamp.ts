import { extractTimestamp } from "@/lib/parser/extract-timestamp";

/** Prefer W&B GraphQL `node.timestamp`; fall back to embedded log prefix. */
export function resolveLogTimestamp(
  wandbTimestamp: string | null | undefined,
  rawLine: string,
): string | null {
  const fromWandb = wandbTimestamp?.trim();
  if (fromWandb) {
    return fromWandb;
  }
  return extractTimestamp(rawLine).timestamp;
}
