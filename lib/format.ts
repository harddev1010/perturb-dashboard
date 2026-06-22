export function formatMetric(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return value.toFixed(6);
}

export function formatOptionalInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return String(Math.round(value));
}

export function formatLogTime(value: string | null | undefined): string {
  if (!value) return "—";

  const isoMatch = value.match(
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?Z?$/,
  );
  if (isoMatch) {
    return `${isoMatch[1]} ${isoMatch[2]}`;
  }

  const pyMatch = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(?:,\d+)?/);
  if (pyMatch) {
    return `${pyMatch[1]} ${pyMatch[2]}`;
  }

  return value
    .replace(/\.\d{3}Z?$/i, "")
    .replace(/Z$/i, "")
    .replace("T", " ")
    .replace(/,\d{3}$/, "")
    .trim();
}
