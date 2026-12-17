import { dailyRent, daysInMonth } from './rent';

describe('daily rent', () => {
  it('counts the days of the month, leap February included', () => {
    expect(daysInMonth(new Date(2026, 1, 10))).toBe(28);
    expect(daysInMonth(new Date(2024, 1, 10))).toBe(29);
    expect(daysInMonth(new Date(2026, 3, 10))).toBe(30);
    expect(daysInMonth(new Date(2026, 0, 10))).toBe(31);
  });

  it('divides the rent by the days of the stay start month', () => {
    expect(dailyRent(9000, new Date(2026, 1, 10))).toBe(321); // 9000 / 28
    expect(dailyRent(9000, new Date(2026, 3, 10))).toBe(300); // 9000 / 30
    expect(dailyRent(9300, new Date(2026, 0, 10))).toBe(300); // 9300 / 31
  });
});
