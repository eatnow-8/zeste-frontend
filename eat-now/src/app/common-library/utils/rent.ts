/** Days in the month of a date (28-31; leap-year aware). */
export function daysInMonth(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

/** Price of one day of a stay: the monthly rent divided by the days of the month the stay starts in. */
export function dailyRent(monthlyRent: number, stayStart: Date | string | null | undefined): number {
  const d = stayStart ? new Date(stayStart) : new Date();
  return Math.round(monthlyRent / daysInMonth(isNaN(d.getTime()) ? new Date() : d));
}
