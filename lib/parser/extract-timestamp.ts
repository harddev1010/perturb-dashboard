const LOG_PREFIX =
  /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3}) \| [^|]+ \| [^|]+ \| (.*)$/;

export function extractTimestamp(rawLine: string): {
  timestamp: string | null;
  message: string;
} {
  const trimmed = rawLine.trim();
  if (!trimmed) {
    return { timestamp: null, message: "" };
  }

  const match = trimmed.match(LOG_PREFIX);
  if (match) {
    return { timestamp: match[1], message: match[2].trim() };
  }

  return { timestamp: null, message: trimmed };
}
