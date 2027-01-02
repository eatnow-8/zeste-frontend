import { PoliceVerificationComponent } from './police-verification.component';
import { PoliceRow } from './police-verification.service';
import { PoliceUpdateDialogComponent } from './police-update-dialog.component';
import { missingDetails } from '../police-form';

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

  it('asks before verifying a tenant with no date, number or file', () => {
    const dialog = (over: object) => Object.assign(Object.create(PoliceUpdateDialogComponent.prototype), {
      status: 'VERIFIED', submittedOn: '', referenceNumber: '', file: null, bulk: false, data: { rows: [row({})] }, ...over
    }) as PoliceUpdateDialogComponent;
    expect(dialog({}).lacksProof).toBeTrue();
    expect(dialog({ submittedOn: '2026-01-01' }).lacksProof).toBeFalse();
    expect(dialog({ referenceNumber: 'A1' }).lacksProof).toBeFalse();
    expect(dialog({ status: 'SUBMITTED' }).lacksProof).toBeFalse();
  });

  it('names the details missing from the police form', () => {
    expect(missingDetails({ fullName: 'A', nationality: 'Indian' })).toEqual(
      ['gender', 'permanent address', 'ID proof', 'ID number', 'emergency contact']);
  });
});
