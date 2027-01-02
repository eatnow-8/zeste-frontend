/** Keys that hold ids or files: matching them would return rows for no visible reason. */
const HIDDEN_KEY = /^_?id$|Ids?$|[Tt]humb|photo|picture|signature|base64|^terms$/;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** An ISO date is also searchable the way screens show it: "05 Jan, 2027", "05 Jan 2027", "Jan 5, 2027". */
function shownDate(value: string): string {
  const [, y, m, d] = /^(\d{4})-(\d{2})-(\d{2})/.exec(value) ?? [];
  if (!y) return '';
  const month = MONTHS[Number(m) - 1];
  return ` ${d} ${month} ${y} ${d} ${month}, ${y} ${month} ${Number(d)}, ${y}`;
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value.replace(/_/g, ' ') + shownDate(value);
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
