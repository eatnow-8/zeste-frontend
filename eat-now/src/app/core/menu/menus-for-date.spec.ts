import { ScheduledMenu, menusForDate } from './menus-for-date';

describe('menusForDate', () => {
  const weekly: ScheduledMenu = { mealTypeId: 'lunch', menuType: 'WEEKLY', dayOfWeek: 'FRIDAY', createdAt: '2027-01-01T09:00:00' };
  const daily: ScheduledMenu = { mealTypeId: 'snacks', menuType: 'DATE', menuDate: '2027-01-04', recurrence: 'DAILY', validTill: '2027-01-08' };
  const oneDay: ScheduledMenu = { mealTypeId: 'lunch', menuType: 'DATE', menuDate: '2027-01-08' };
  const on = (d: string, menus = [weekly, daily, oneDay]) => menusForDate(menus, new Date(`${d}T00:00:00`));

  it('repeats a daily menu up to Valid Till', () => {
    expect(on('2027-01-04')).toEqual([daily]);
    expect(on('2027-01-07')).toEqual([daily]);
    expect(on('2027-01-09')).toEqual([]);
  });

  it('prefers the one-day menu and leaves weeks before a weekly menu alone', () => {
    expect(on('2027-01-08')).toEqual([oneDay, daily]);
    expect(on('2027-01-01')).toEqual([weekly]);
    expect(on('2026-12-25')).toEqual([]);
  });

  it('skips removed menus', () => {
    expect(on('2027-01-01', [{ ...weekly, active: false }])).toEqual([]);
  });
});
