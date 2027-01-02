import { buildDashboardView, formatInr } from './dashboard-view';
import { DashboardSummary } from './dashboard.model';

describe('buildDashboardView', () => {
  const empty = { focus: 'staff' as const, inventory: null, orders: [], payments: [] };

  it('shows no money to a role the API gave none', () => {
    const summary: DashboardSummary = {
      bookingStatus: { activeResidents: 5, pendingCheckIn: 1, totalCapacity: 10 },
      complaintStats: { open: 2, inProgress: 1, resolvedThisMonth: 3, monthly: [] },
      serviceRequests: []
    };
    const view = buildDashboardView({ ...empty, summary });
    expect(JSON.stringify(view)).not.toContain('₹');
    expect(view.feed.title).toBe('Upcoming check-ins');
    expect(view.bar.title).toBe('Complaints by status');
  });

  it('gives owners collections and property managers complaints and staff', () => {
    const summary: DashboardSummary = {
      bookingStatus: { activeResidents: 1, pendingCheckIn: 0, overdueRentInvoices: 0, totalCapacity: 2 },
      revenue: { period: '6M', totalCollected: 0, averagePerMonth: 0, bestMonth: null, pendingAmount: 0, monthExpense: 0, chart: [] },
      complaintStats: { open: 0, inProgress: 0, resolvedThisMonth: 0, monthly: [] },
      staffCount: 3
    };
    const titles = (focus: 'owner' | 'manager') =>
      buildDashboardView({ ...empty, focus, summary }).kpis.slice(4).map(k => k.title);
    expect(titles('owner')).toEqual(['Collected This Month', 'Net This Month']);
    expect(titles('manager')).toEqual(['Open Complaints', 'Staff']);
  });

  it('keeps the role layout with placeholders before data arrives', () => {
    const view = buildDashboardView({ ...empty, focus: 'inventory', summary: null });
    expect(view.kpis.map(k => k.value)).toEqual(['—', '—', '—', '—']);
    expect(view.headline.label).toBe('Stock units');
  });

  it('shows collections instead of complaints and beds to a finance role', () => {
    const summary: DashboardSummary = {
      bookingStatus: { overdueRentInvoices: 4 },
      revenue: { period: '6M', totalCollected: 100, averagePerMonth: 100, bestMonth: null, pendingAmount: 50, monthExpense: 30, chart: [] },
      monthlyRevenue: [{ label: 'Dec 2026', amount: 100 }]
    };
    const view = buildDashboardView({ ...empty, focus: 'finance', summary });
    expect(view.table.title).toBe('Monthly collections');
    expect(view.donut?.title).toBe('Collection status');
    expect(view.kpis.map(k => k.value)).toContain('₹70');
  });
});

describe('dashboard texts', () => {
  it('puts the minus before the rupee sign and uses the singular for one', () => {
    expect(formatInr(-13182)).toBe('-₹13,182');
    const view = buildDashboardView({ focus: 'owner', inventory: null, orders: [], payments: [], summary: {
      bookingStatus: { totalCapacity: 1 },
      bedOccupancy: { totalBeds: 1, occupiedBeds: 0, reservedBeds: 0, vacantBeds: 1, occupiedPercentage: 0, reservedPercentage: 0, vacantPercentage: 100 }
    } });
    expect(view.donut?.slices[2].display).toBe('1 bed');
    expect(view.kpis.map(k => k.value)).toContain('1 Bed');
  });
});
