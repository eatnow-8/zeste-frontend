/** Expiry classification shared by the batch list and the batch details sheet. */
export type BatchExpiryLevel = 'expired' | 'soon' | 'ok' | 'none';

export interface BatchExpiryInfo {
  level: BatchExpiryLevel;
  /** Whole days until expiry (negative once expired); null without an expiry date. */
  days: number | null;
  label: string;
  /** Global status-pill class from styles/_tables.scss. */
  pillClass: string;
}

/** Batches expiring within this many days are highlighted. */
export const EXPIRY_WARNING_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parses `yyyy-MM-dd` (or an ISO date-time) as a local calendar date. */
function toLocalDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function batchExpiryInfo(expiryDate: string | null | undefined, today: Date = new Date()): BatchExpiryInfo {
  const expiry = expiryDate ? toLocalDate(expiryDate) : null;
  if (!expiry) {
    return { level: 'none', days: null, label: 'No expiry', pillClass: 'status-maintenance' };
  }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((expiry.getTime() - start.getTime()) / DAY_MS);
  if (days < 0) {
    return { level: 'expired', days, label: `Expired ${-days} day${days === -1 ? '' : 's'} ago`, pillClass: 'status-terminated' };
  }
  if (days <= EXPIRY_WARNING_DAYS) {
    const label = days === 0 ? 'Expires today' : `Expires in ${days} day${days === 1 ? '' : 's'}`;
    return { level: 'soon', days, label, pillClass: 'status-on-leave' };
  }
  return { level: 'ok', days, label: 'Good', pillClass: 'status-available' };
}
