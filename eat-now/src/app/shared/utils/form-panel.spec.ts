import { monthOptions, toDate, toIsoDate } from './form-panel';

describe('form-panel date helpers', () => {
  it('toDate returns null for empty or malformed input', () => {
    expect(toDate(null)).toBeNull();
    expect(toDate('')).toBeNull();
    expect(toDate('garbage')).toBeNull();
    expect(toDate('2026-00-00')).toBeNull();
  });

  it('toDate keeps the calendar day and returns the same object for the same day', () => {
    const d = toDate('2026-12-31T23:59:00Z')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 31]);
    expect(toDate('2026-12-31')).toBe(d);
  });

  it('toIsoDate round-trips without a timezone shift and handles empty', () => {
    expect(toIsoDate(null)).toBe('');
    expect(toIsoDate(undefined)).toBe('');
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toIsoDate(toDate('2024-02-29'))).toBe('2024-02-29');
  });

  it('monthOptions lists the requested number of months, newest first, across year ends', () => {
    const list = monthOptions(14);
    expect(list.length).toBe(14);
    expect(new Set(list.map(m => m.value)).size).toBe(14);
    expect(list[0].value > list[13].value).toBeTrue();
  });
});
