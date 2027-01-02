import { calendarDaysUntil } from './tenant-home.component';

describe('calendarDaysUntil', () => {
  const today = new Date(2027, 0, 2, 23, 0);

  it('counts calendar days, negative once the date is past', () => {
    expect(calendarDaysUntil('2026-12-31', today)).toBe(-2);
    expect(calendarDaysUntil('2027-01-02', today)).toBe(0);
    expect(calendarDaysUntil('2027-01-05', today)).toBe(3);
  });
});
