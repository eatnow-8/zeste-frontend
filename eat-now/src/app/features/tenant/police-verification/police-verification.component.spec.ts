import { PoliceVerificationComponent } from './police-verification.component';
import { PoliceRow } from './police-verification.service';

describe('PoliceVerificationComponent rules', () => {
  const rules = PoliceVerificationComponent.prototype;
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toLocaleDateString('en-CA');
  const row = (over: Partial<PoliceRow>) => ({ status: 'NOT_STARTED', checkInDate: daysAgo(10), ...over }) as PoliceRow;

  it('flags only unsubmitted tenants after a week', () => {
    expect(rules.isOverdue.call(rules, row({}))).toBeTrue();
    expect(rules.isOverdue.call(rules, row({ status: 'SUBMITTED' }))).toBeFalse();
    expect(rules.isOverdue.call(rules, row({ checkInDate: daysAgo(2) }))).toBeFalse();
  });

  it('treats only a stated non-Indian nationality as foreign', () => {
    expect(rules.isForeign(row({ nationality: null }))).toBeFalse();
    expect(rules.isForeign(row({ nationality: 'Indian' }))).toBeFalse();
    expect(rules.isForeign(row({ nationality: 'Nepali' }))).toBeTrue();
  });

  it('selects and clears the whole page', () => {
    const page = Object.create(rules) as PoliceVerificationComponent;
    Object.assign(page, { rows: [row({ id: 'a' }), row({ id: 'b' })], selected: new Set<string>() });
    page.toggleAll(true);
    expect(page.allSelected).toBeTrue();
    page.toggle('a', false);
    expect([...page.selected]).toEqual(['b']);
  });
});
