/** Keys that hold ids or files: matching them would return rows for no visible reason. */
const HIDDEN_KEY = /^_?id$|Ids?$|[Tt]humb|photo|picture|signature|base64|^terms$/;

function textOf(value: unknown): string {
  if (typeof value === 'string') return value.replace(/_/g, ' ');
  if (typeof value === 'number') return String(value);
  if (!value || typeof value !== 'object') return '';
  return Object.entries(value)
    .filter(([key]) => !HIDDEN_KEY.test(key))
    .map(([, v]) => textOf(v))
    .join(' ');
}

/** Multi-word search over every text field of a row: each word must appear somewhere. */
export function filterRows<T>(rows: T[], query: string): T[] {
  const words = query.toLowerCase().replace(/_/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter(row => {
    const text = textOf(row).toLowerCase();
    return words.every(word => text.includes(word));
  });
}
