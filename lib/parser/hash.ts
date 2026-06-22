import { createHash } from "crypto";

export function hashRawLog(rawLog: string): string {
  return createHash("sha256").update(rawLog).digest("hex");
}
