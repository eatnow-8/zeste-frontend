/**
 * Shared `*ngFor` trackBy for lists of API records.
 *
 * Without trackBy, Angular tracks rows by object identity, so every reload/refresh/page change
 * (new objects from the server) and every getter that returns a fresh array destroys and
 * re-creates all row DOM. Tracking by the record's stable key lets Angular reuse the rows.
 * Falls back to the index for items without a key (positional reuse, still cheaper than rebuild).
 */
export function trackRow(index: number, item: unknown): unknown {
  if (item !== null && typeof item === 'object') {
    const rec = item as Record<string, unknown>;
    return rec['id'] ?? rec['code'] ?? rec['txnId'] ?? index;
  }
  return item ?? index;
}
