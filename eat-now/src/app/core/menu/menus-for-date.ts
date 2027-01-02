export interface ScheduledMenu {
  mealTypeId: string;
  menuType: string;
  menuDate?: string | null;   // yyyy-MM-dd
  dayOfWeek?: string | null;  // MONDAY ...
  recurrence?: string | null; // DATE menus: ONE_TIME (or empty) | DAILY | WEEKLY | MONTHLY
  validTill?: string | null;
  createdAt?: string | null;
  active?: boolean;
}

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 0 = not served that day; a higher number wins over a lower one. */
function rank(menu: ScheduledMenu, date: Date): number {
  if (menu.active === false) return 0;
  const day = isoDate(date);
  if (menu.menuType === 'WEEKLY') {
    // A weekly menu does not rewrite the weeks before it was created.
    const since = menu.createdAt?.slice(0, 10);
    return menu.dayOfWeek === DAYS[date.getDay()] && (!since || since <= day) ? 1 : 0;
  }
  const start = menu.menuDate?.slice(0, 10);
  if (!start) return 0;
  if (!menu.recurrence || menu.recurrence === 'ONE_TIME') return start === day ? 3 : 0;
  if (day < start || (menu.validTill && day > menu.validTill.slice(0, 10))) return 0;
  const first = new Date(`${start}T00:00:00`);
  const repeats = menu.recurrence === 'DAILY'
    || (menu.recurrence === 'WEEKLY' && first.getDay() === date.getDay())
    || (menu.recurrence === 'MONTHLY' && first.getDate() === date.getDate());
  return repeats ? 2 : 0;
}

/**
 * The menus served on a date, one per meal type: a one-day menu beats a repeating one, which beats
 * a weekly one; among equals the newest wins. Owner planner and tenant screens must all use this.
 */
export function menusForDate<T extends ScheduledMenu>(menus: T[], date: Date): T[] {
  const best = new Map<string, { menu: T; rank: number }>();
  for (const menu of menus) {
    const r = rank(menu, date);
    const current = best.get(menu.mealTypeId);
    if (r && (!current || r > current.rank || (r === current.rank && (menu.createdAt ?? '') > (current.menu.createdAt ?? '')))) {
      best.set(menu.mealTypeId, { menu, rank: r });
    }
  }
  return [...best.values()].map(b => b.menu);
}
