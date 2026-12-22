import { PlatformData, buildPlatformView } from './platform-view';

const pay = (amount: number, paidAt: string, kind = 'PLAN', clientId = 'a') =>
  ({ id: paidAt, clientId, amount, status: 'SUCCESS', kind, planPackageId: 'p1', createdAt: paidAt, paidAt }) as any;
const sub = (clientId: string, status: string, cycleAmount: number, billingEndDate: string) =>
  ({ id: clientId, clientId, packageId: 'p1', status, cycleAmount, billingEndDate }) as any;

const data: PlatformData = {
  hostels: { total: 4, records: [{ clientId: 'a', childClientId: 'a1', hostelName: 'Branch' }, { clientId: 'a', hostelName: 'Sunrise' },
    { clientId: 'b' }, { clientId: 'b', childClientId: 'b1', active: false }] },
  subscriptions: [sub('a', 'ACTIVE', 999, '2026-12-30'), sub('b', 'ACTIVE', 0, '2027-12-01'), sub('c', 'EXPIRED', 500, '2026-11-01')],
  plans: [{ id: 'p1', name: 'Pro' }],
  payments: [pay(1000, '2026-12-20T10:00:00'), pay(200, '2026-12-01T00:10:00', 'ADDON'), pay(500, '2026-08-05T09:00:00'), pay(9999, '2025-11-30T09:00:00'), pay(0, '2026-12-21T09:00:00')],
  period: '6M',
  today: new Date(2026, 11, 23)
};

describe('buildPlatformView', () => {
  it('counts hostels, owners and plans, and sums only the period', () => {
    const view = buildPlatformView(data);
    expect(view.kpis.map(k => k.value)).toEqual(['3', '2', '1', '1', '1', '1']);
    expect(view.headline.value).toBe('₹1,700');
    expect(view.donut?.centerValue).toBe('2');
    expect(view.table.rows[0].map(c => c.text)).toEqual(['Sunrise', 'Pro', '2026-12-30', 'Active']);
    expect(view.feed.rows[0][3].text).toBe('₹1,000');
  });

  it('counts an owner once, and shows no counts from a cut-off hostel list', () => {
    const extra = { ...sub('a', 'ACTIVE', 0, ''), childClientId: 'a1' };
    const view = buildPlatformView({ ...data, subscriptions: [...(data.subscriptions || []), extra],
      hostels: { total: 600, records: data.hostels?.records || [] } });
    expect(view.kpis.map(k => k.value)).toEqual(['—', '—', '1', '1', '1', '1']);
  });

  it('follows the period and splits add-ons from plans', () => {
    const view = buildPlatformView({ ...data, period: 'MONTH' });
    expect(view.headline.value).toBe('₹1,200');
    expect(view.bar.labels.length).toBe(23);
    expect(view.line.series[0].data[11]).toBe(1000);
    expect(view.line.series[1].data[11]).toBe(200);
  });

  it('shows dashes, not zeros, when a source failed', () => {
    const view = buildPlatformView({ ...data, hostels: null, subscriptions: null, payments: null });
    expect(view.kpis.every(k => k.value === '—')).toBeTrue();
    expect(view.headline.value).toBe('—');
    expect(view.donut).toBeNull();
    expect(view.feed.empty).toContain('Could not load');
  });
});
