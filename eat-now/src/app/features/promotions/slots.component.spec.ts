import { ALL_RESIDENT, PromoSlotsComponent } from './slots.component';

describe('PromoSlotsComponent screen picker', () => {
  const page = PromoSlotsComponent.prototype;
  const card = (routes: string[]) => ({ routes }) as any;

  it('adds a screen once and removes it on the second toggle', () => {
    const c = card([]);
    page.toggle(c, '/core/tenant/pay');
    expect(page.has(c, '/core/tenant/pay')).toBeTrue();
    page.toggle(c, '/core/tenant/pay');
    expect(c.routes).toEqual([]);
  });

  it('keeps other screens when one is removed', () => {
    const c = card(['/a', '/b']);
    page.toggle(c, '/a');
    expect(c.routes).toEqual(['/b']);
  });

  it('labels the wildcard and falls back to the raw route for unknown screens', () => {
    expect(page.label(ALL_RESIDENT)).toBe('All resident screens');
    expect(page.label('/not/a/known/route')).toBe('/not/a/known/route');
  });
});
