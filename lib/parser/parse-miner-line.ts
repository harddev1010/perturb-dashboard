import type { ParsedMinerLine } from "@/types";
import { extractTimestamp } from "./extract-timestamp";

const FIELD_NAMES = [
  "uid",
  "status",
  "score",
  "response_time_ms",
  "processed",
  "reason",
  "norm",
  "rmse",
  "epsilon",
  "ssim",
  "psnr_db",
  "linf",
] as const;

type FieldName = (typeof FIELD_NAMES)[number];

const FIELD_PATTERN = new RegExp(
  `(?:^|\\s)(${FIELD_NAMES.join("|")})=(\\S+)`,
  "g",
);

function parseIntField(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function parseFloatField(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function parseMinerLine(message: string): ParsedMinerLine | null {
  if (!message || !message.includes("uid=")) {
    return null;
  }

  const fields: Partial<Record<FieldName, string>> = {};
  for (const match of message.matchAll(FIELD_PATTERN)) {
    fields[match[1] as FieldName] = match[2];
  }

  const minerUid = parseIntField(fields.uid);
  if (minerUid === null) {
    return null;
  }

  return {
    minerUid,
    status: parseIntField(fields.status),
    score: parseFloatField(fields.score),
    responseTimeMs: parseIntField(fields.response_time_ms),
    processed: parseIntField(fields.processed),
    reason: fields.reason ?? null,
    norm: parseFloatField(fields.norm),
    rmse: parseFloatField(fields.rmse),
    epsilon: parseFloatField(fields.epsilon),
    ssim: parseFloatField(fields.ssim),
    psnrDb: parseFloatField(fields.psnr_db),
    linf: parseFloatField(fields.linf),
  };
}

export function parseMinerLineFromRaw(rawLine: string): ParsedMinerLine | null {
  const { message } = extractTimestamp(rawLine);
  return parseMinerLine(message);
}
