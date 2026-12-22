import { PlatformTransaction, TenantSubscription, subscriptionStatusLabel, toIsoDate } from '../../features/finance/services/subscription.models';
import { DashboardPeriod } from './dashboard.model';
import { DashboardView, ViewKpi, ViewTable, formatInr } from './dashboard-view';

/**
 * The CEO dashboard: the platform's own figures (hostels, plans, plan revenue), never hostel rent.
 * Same cards as every other role. Each source is `undefined` while loading and `null` if its call failed.
 */
export interface PlatformData {
  /** Onboarding rows: an owner's main hostel has no childClientId, a branch has one. */
  hostels: { total: number; records: { clientId: string; childClientId?: string | null; hostelName?: string; active?: boolean }[] } | null | undefined;
  subscriptions: TenantSubscription[] | null | undefined;
  plans: { id: string; name: string }[];
  /** Successful plan and add-on payments of the last 12 months or more. */
  payments: PlatformTransaction[] | null | undefined;
  period: DashboardPeriod;
  today: Date;
}

const EXPIRING_DAYS = 30;

/** One subscription per owner, picked as the server does: the owner's own row, else the latest one. */
function ownerRows(subs: TenantSubscription[]): TenantSubscription[] {
  const rank = (s: TenantSubscription) => `${s.childClientId ? 0 : 1}${s.updatedAt || ''}`;
  const byOwner = new Map<string, TenantSubscription>();
  subs.forEach(s => {
    const seen = byOwner.get(s.clientId);
    if (!seen || rank(s) > rank(seen)) byOwner.set(s.clientId, s);
  });
  return [...byOwner.values()];
}

const paidDay = (p: PlatformTransaction): string => String(p.paidAt || p.createdAt || '').slice(0, 10);
const sum = (rows: PlatformTransaction[]): number => rows.reduce((t, p) => t + (p.amount || 0), 0);
const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Chart buckets of the period: days for Week and Month, months for 6M and Year. `key` is a date prefix. */
function buckets(period: DashboardPeriod, today: Date): { key: string; label: string }[] {
  const y = today.getFullYear();
  const m = today.getMonth();
  const day = (d: Date) => ({ key: toIsoDate(d), label: d.toLocaleString('en-IN', { day: 'numeric', month: 'short' }) });
  const month = (d: Date) => ({ key: toIsoDate(d).slice(0, 7), label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }) });
  if (period === 'WEEK') return Array.from({ length: 7 }, (_, i) => day(addDays(today, i - 6)));
  if (period === 'MONTH') return Array.from({ length: today.getDate() }, (_, i) => day(new Date(y, m, i + 1)));
  const count = period === 'YEAR' ? m + 1 : 6;
  return Array.from({ length: count }, (_, i) => month(new Date(y, m - count + 1 + i, 1)));
}

/** Revenue of each of the last `count` months, oldest first; keys are yyyy-MM. */
export function monthlyPlanRevenue(payments: PlatformTransaction[], today: Date, count = 12) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - count + 1 + i, 1);
    const key = toIsoDate(d).slice(0, 7);
    const rows = payments.filter(p => paidDay(p).startsWith(key));
    const addOns = sum(rows.filter(p => p.kind === 'ADDON'));
    return { key, label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }), plans: sum(rows) - addOns, addOns, total: sum(rows) };
  });
}

export function buildPlatformView(data: PlatformData): DashboardView {
  const { hostels, today, period } = data;
  const subscriptions = data.subscriptions && ownerRows(data.subscriptions);
  // Plans assigned by hand are recorded as ₹0 payments: not money received.
  const payments = data.payments && data.payments.filter(p => p.amount > 0);
  const todayKey = toIsoDate(today);
  const soonKey = toIsoDate(addDays(today, EXPIRING_DAYS));

  const planNames = new Map(data.plans.map(p => [p.id, p.name]));
  const planName = (id?: string | null) => (id && planNames.get(id)) || id || '—';
  // The owner's main hostel names them; a branch only if that row is missing.
  const hostelName = (id: string) => {
    const own = (hostels?.records || []).filter(h => h.clientId === id && h.hostelName);
    return (own.find(h => !h.childClientId) || own[0])?.hostelName || id;
  };
  // Counts need every row: the server sends at most 500, so beyond that show '—' rather than a short count.
  const open = hostels && hostels.records.length >= hostels.total ? hostels.records.filter(h => h.active !== false) : null;

  const live = (subscriptions || []).filter(s => s.status === 'ACTIVE' || s.status === 'GRACE');
  const paying = live.filter(s => (s.cycleAmount || 0) > 0);
  const expiring = paying.filter(s => !!s.billingEndDate && s.billingEndDate >= todayKey && s.billingEndDate <= soonKey);
  const lapsed = (subscriptions || []).filter(s => s.status === 'GRACE' || s.status === 'EXPIRED');

  const range = buckets(period, today);
  const perBucket = range.map(b => sum((payments || []).filter(p => paidDay(p).startsWith(b.key))));
  const periodRows = (payments || []).filter(p => range.some(b => paidDay(p).startsWith(b.key)));
  const periodTotal = sum(periodRows);
  const best = perBucket.reduce((a, v, i) => (v > perBucket[a] ? i : a), 0);
  const months = monthlyPlanRevenue(payments || [], today);

  const tile = (title: string, icon: string, tone: ViewKpi['tone'], n: number | null): ViewKpi =>
    ({ title, icon, tone, value: n === null ? '—' : n.toLocaleString('en-IN') });
  const fromSubs = (n: number) => (subscriptions ? n : null);

  const byPlan = new Map<string, number>();
  live.forEach(s => byPlan.set(planName(s.packageId), (byPlan.get(planName(s.packageId)) || 0) + 1));
  const sorted = [...byPlan.entries()].sort((a, b) => b[1] - a[1]);
  const parts = sorted.slice(0, 2);
  const rest = sorted.slice(2).reduce((t, [, n]) => t + n, 0);
  if (rest) parts.push(['Other', rest]);

  const state = (source: unknown, empty: string) =>
    source === undefined ? 'Loading...' : !source ? 'Could not load. Reload to try again.' : empty;

  const table: ViewTable = {
    title: 'Upcoming renewals', headers: ['Hostel', 'Plan', 'Ends on', 'DASHBOARD.STATUS'],
    rows: [...paying]
      .filter(s => !!s.billingEndDate)
      .sort((a, b) => (a.billingEndDate || '').localeCompare(b.billingEndDate || ''))
      .slice(0, 4)
      .map(s => [
        { text: hostelName(s.clientId), css: 'tx-name' }, { text: planName(s.packageId) }, { text: s.billingEndDate || '' },
        { text: subscriptionStatusLabel(s.status), badge: s.status === 'ACTIVE' ? 'active' : 'pending' }
      ]),
    empty: state(subscriptions, 'No paid plans yet.'),
    viewAll: '/core/finance/platform-subscriptions'
  };

  const feed: ViewTable = {
    title: 'Recent plan payments', headers: ['Hostel', 'Plan', 'Date', 'DASHBOARD.AMOUNT'],
    rows: [...(payments || [])]
      .sort((a, b) => paidDay(b).localeCompare(paidDay(a)))
      .slice(0, 4)
      .map(p => [
        { text: hostelName(p.clientId), css: 'tx-name' },
        { text: p.kind === 'ADDON' ? 'Add-on pack' : planName(p.planPackageId) },
        { text: paidDay(p) }, { text: formatInr(p.amount), css: 'tx-amount' }
      ]),
    empty: state(payments, 'No plan payments yet.'),
    viewAll: '/core/finance/plan-payments'
  };

  const periodName = { WEEK: '7 days', MONTH: 'this month', '6M': '6 months', YEAR: 'this year' }[period];

  return {
    headline: { label: `Plan revenue (${periodName})`, value: payments ? formatInr(periodTotal) : '—' },
    donut: live.length
      ? {
          title: 'Subscriptions by plan', subtitle: 'Active and grace period', centerLabel: 'subscriptions',
          centerValue: String(live.length),
          slices: parts.map(([label, value]) => ({ label, value, display: String(value), percent: (value / live.length) * 100 }))
        }
      : null,
    kpis: [
      tile('Hostels incl. Branches', 'bi-buildings', 'primary', open ? open.length : null),
      tile('Hostel Owners', 'bi-person-badge', 'info', open ? new Set(open.filter(h => !h.childClientId).map(h => h.clientId)).size : null),
      tile('Paid Plans', 'bi-currency-rupee', 'success', fromSubs(paying.length)),
      tile('Free Plans', 'bi-gift', 'info', fromSubs(live.length - paying.length)),
      tile(`Expiring in ${EXPIRING_DAYS} Days`, 'bi-hourglass-split', 'error', fromSubs(expiring.length)),
      tile('Grace or Expired', 'bi-exclamation-triangle', 'error', fromSubs(lapsed.length))
    ],
    table,
    bar: {
      title: 'Plan revenue', labels: payments ? range.map(b => b.label) : [],
      series: [{ label: 'Revenue', data: payments ? perBucket : [] }], hasPeriod: true,
      footer: payments
        ? [
            { label: 'Total', value: formatInr(periodTotal) },
            { label: 'Best', value: perBucket[best] ? `${range[best].label} - ${formatInr(perBucket[best])}` : '—' },
            { label: 'Payments', value: periodRows.length.toLocaleString('en-IN') }
          ]
        : []
    },
    line: {
      title: 'Plans vs add-ons, last 12 months', labels: payments ? months.map(m => m.label) : [],
      series: [
        { label: 'Plans', data: payments ? months.map(m => m.plans) : [] },
        { label: 'Add-ons', data: payments ? months.map(m => m.addOns) : [] }
      ]
    },
    feed
  };
}
