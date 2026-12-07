/**
 * Helpers for Angular Material datepickers.
 *
 * The APIs exchange plain dates as 'yyyy-MM-dd' strings, while mat-datepicker works with Date objects.
 * Bind ISO strings into the picker with `parseIsoDate` (local midnight, so no time-zone day shift)
 * and turn the picked value back into a string with `toIsoDateString` before sending it.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

/** 'yyyy-MM-dd' (or a longer ISO timestamp) -> Date at local midnight; null when empty or invalid. */
export function parseIsoDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  const m = ISO_DATE.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
}

/** Date (or ISO string) -> local 'yyyy-MM-dd'; '' when empty or invalid. */
export function toIsoDateString(value: Date | string | null | undefined): string {
  const d = parseIsoDate(value);
  if (!d) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Date -> 'yyyy-MM' (month pickers); '' when empty or invalid. */
export function toIsoMonthString(value: Date | string | null | undefined): string {
  return toIsoDateString(value).substring(0, 7);
}
