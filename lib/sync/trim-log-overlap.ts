/** Longest suffix of `storedTail` that matches a prefix of `incoming`. */
export function findLogOverlapLength(
  storedTail: string[],
  incoming: string[],
): number {
  const maxOverlap = Math.min(storedTail.length, incoming.length);

  for (let overlap = maxOverlap; overlap >= 1; overlap -= 1) {
    let matches = true;
    for (let i = 0; i < overlap; i += 1) {
      if (storedTail[storedTail.length - overlap + i] !== incoming[i]) {
        matches = false;
        break;
      }
    }
    if (matches) {
      return overlap;
    }
  }

  return 0;
}

export function trimLogOverlap<T>(
  storedTail: string[],
  incoming: T[],
  lineOf: (entry: T) => string,
): { trimmed: T[]; overlapLength: number } {
  const incomingLines = incoming.map(lineOf);
  const overlapLength = findLogOverlapLength(storedTail, incomingLines);
  return {
    trimmed: incoming.slice(overlapLength),
    overlapLength,
  };
}
