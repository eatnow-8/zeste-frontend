import { DashboardSummary, InventoryOrder, InventorySummary } from './dashboard.model';

/**
 * Content of the dashboard cards (the CEO's are in platform-view.ts). The layout is the same for every role: the API returns only
 * the sections the caller may see (null otherwise) and each card shows the best data available.
 */
export interface ViewCell { text: string; badge?: string; css?: string; }
export interface ViewTable { title: string; headers: string[]; rows: ViewCell[][]; empty: string; viewAll?: string; total?: number; }
export interface ViewChart { title: string; labels: string[]; series: { label: string; data: number[] }[]; }
export interface ViewStat { label: string; value: string; highlight?: boolean; }
export interface ViewKpi { title: string; value: string; icon: string; tone: 'success' | 'info' | 'error' | 'primary'; }
export interface ViewSlice { label: string; value: number; display: string; percent: number; }

export interface DashboardView {
  headline: ViewStat;
  donut: { title: string; subtitle: string; centerLabel: string; centerValue: string; slices: ViewSlice[] } | null;
  kpis: ViewKpi[];
  table: ViewTable;
  bar: ViewChart & { footer: ViewStat[]; hasPeriod: boolean };
  line: ViewChart;
  feed: ViewTable;
}

/** Whose dashboard this is: picks the stat boxes and whether money is shown, also before data arrives. */
export type DashboardFocus = 'owner' | 'manager' | 'operations' | 'finance' | 'staff' | 'inventory';

export interface DashboardViewData {
  focus: DashboardFocus;
  summary: DashboardSummary | null;
  inventory: InventorySummary | null;
  orders: InventoryOrder[];
  payments: { name: string; type: string; scheme: string; status: string; amount: string }[];
}

const MAX_KPIS = 6;

type KpiKey = 'tenants' | 'checkIn' | 'overdue' | 'capacity' | 'open' | 'staff' | 'collected' | 'expense' | 'net'
  | 'progress' | 'resolved' | 'items' | 'lowStock' | 'orders' | 'suppliers';

const ALL_KPIS: KpiKey[] = ['tenants', 'checkIn', 'overdue', 'capacity', 'open', 'staff', 'collected', 'expense', 'net',
  'progress', 'resolved'];

// The first four also show as '—' while loading.
const KPI_ORDER: Record<DashboardFocus, KpiKey[]> = {
  owner: ['tenants', 'checkIn', 'overdue', 'capacity', 'collected', 'net'],
  manager: ['tenants', 'checkIn', 'overdue', 'capacity', 'open', 'staff'],
  operations: ['open', 'progress', 'resolved', 'tenants', 'checkIn', 'capacity'],
  finance: ['tenants', 'checkIn', 'overdue', 'collected', 'expense', 'net'],
  staff: ['tenants', 'checkIn', 'capacity', 'open', 'progress', 'resolved'],
  inventory: ['items', 'lowStock', 'orders', 'suppliers']
};

const showsMoney = (focus: DashboardFocus): boolean => focus === 'owner' || focus === 'manager' || focus === 'finance';

export function formatInr(amount: number | null | undefined): string {
  const rupees = Math.round(amount ?? 0);
  return (rupees < 0 ? '-₹' : '₹') + Math.abs(rupees).toLocaleString('en-IN');
}

function titleCase(status: string): string {
  return status.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

const count = (n: number | null | undefined, unit = ''): string =>
  n == null ? '—' : `${n.toLocaleString('en-IN')}${unit ? ' ' + (n === 1 ? unit.replace(/s$/, '') : unit) : ''}`;

function slices(parts: [string, number][], display: (n: number) => string): ViewSlice[] {
  const total = parts.reduce((t, [, n]) => t + n, 0);
  return parts.map(([label, value]) =>
    ({ label, value, display: display(value), percent: total ? (value / total) * 100 : 0 }));
}

function kpis(focus: DashboardFocus, s: DashboardSummary | null, inv: InventorySummary | null): ViewKpi[] {
  const b = s?.bookingStatus;
  const stats = s?.complaintStats;
  const revenue = s?.revenue;
  const collected = s?.monthlyRevenue?.[s.monthlyRevenue.length - 1]?.amount ?? 0;
  const expense = revenue?.monthExpense;
  const tile = (title: string, icon: string, tone: ViewKpi['tone'], value: string | null): ViewKpi & { has: boolean } =>
    ({ title, icon, tone, value: value ?? '—', has: value != null });
  const num = (n: number | null | undefined, unit = ''): string | null => (n == null ? null : count(n, unit));

  const tiles: Record<KpiKey, ViewKpi & { has: boolean }> = {
    tenants: tile('Active Tenants', 'bi-people', 'success', num(b?.activeResidents, 'Persons')),
    checkIn: tile('Pending Check-In', 'bi-box-arrow-in-right', 'info', num(b?.pendingCheckIn, 'Persons')),
    overdue: tile('Overdue Rent', 'bi-exclamation-triangle', 'error', num(b?.overdueRentInvoices, 'Invoices')),
    capacity: tile('Total Capacity', 'bi-door-closed', 'primary', num(b?.totalCapacity, 'Beds')),
    open: tile('Open Complaints', 'bi-chat-square-dots', 'error', num(stats?.open)),
    staff: tile('Staff', 'bi-person-badge', 'info', num(s?.staffCount, 'Members')),
    collected: tile('Collected This Month', 'bi-currency-rupee', 'success', revenue ? formatInr(collected) : null),
    expense: tile('Expenses This Month', 'bi-receipt', 'error', expense == null ? null : formatInr(expense)),
    net: tile('Net This Month', 'bi-graph-up-arrow', 'primary', expense == null ? null : formatInr(collected - expense)),
    progress: tile('In Progress', 'bi-tools', 'info', num(stats?.inProgress)),
    resolved: tile('Resolved This Month', 'bi-check2-circle', 'success', num(stats?.resolvedThisMonth)),
    items: tile('Total Items', 'bi-box-seam', 'success', num(inv?.totalItems)),
    lowStock: tile('Low Stock', 'bi-exclamation-triangle', 'error', num(inv?.lowStockCount, 'Items')),
    orders: tile('Pending Orders', 'bi-cart-check', 'info', num(inv?.pendingPurchaseOrders)),
    suppliers: tile('Suppliers', 'bi-truck', 'primary', num(inv?.activeSuppliers))
  };

  const loaded = focus === 'inventory' ? !!inv : !!s;
  // A custom role may lack some of its focus tiles: fill up from whatever else the API sent.
  const keys = loaded
    ? [...new Set([...KPI_ORDER[focus], ...(focus === 'inventory' ? [] : ALL_KPIS)])].filter(k => tiles[k].has)
    : KPI_ORDER[focus].slice(0, 4);
  const shown = keys.slice(0, MAX_KPIS).map(k => {
    const { title, value, icon, tone } = tiles[k];
    return { title, value, icon, tone };
  });
  // An extra box only while someone is waiting, so it never pushes another figure out.
  const pending = s?.policeVerificationPending;
  if (pending) shown.push({ title: 'Police Verification Pending', value: count(pending, 'Persons'), icon: 'bi-shield-exclamation', tone: 'error' });
  return shown;
}

function donut(s: DashboardSummary | null, inv: InventorySummary | null): DashboardView['donut'] {
  if (inv) {
    const sorted = [...(inv.itemsByCategory || [])].sort((a, b) => b.itemCount - a.itemCount);
    if (!sorted.length) return null;
    const parts: [string, number][] = sorted.slice(0, 2).map(c => [c.category, c.itemCount]);
    const rest = sorted.slice(2).reduce((t, c) => t + c.itemCount, 0);
    if (rest) parts.push(['Other', rest]);
    return { title: 'Items by category', subtitle: 'Across all stores', centerLabel: 'items',
      centerValue: count(inv.totalItems), slices: slices(parts, n => count(n)) };
  }
  const beds = s?.bedOccupancy;
  if (beds) {
    return {
      title: 'Bed occupancy', subtitle: 'Across all hostels', centerLabel: `of ${count(beds.totalBeds, 'beds')}`,
      centerValue: String(beds.occupiedBeds),
      slices: [
        { label: 'Occupied', value: beds.occupiedBeds, display: count(beds.occupiedBeds, 'beds'), percent: beds.occupiedPercentage },
        { label: 'Reserved', value: beds.reservedBeds, display: count(beds.reservedBeds, 'beds'), percent: beds.reservedPercentage },
        { label: 'Vacant', value: beds.vacantBeds, display: count(beds.vacantBeds, 'beds'), percent: beds.vacantPercentage },
        { label: 'Maintenance', value: beds.maintenanceBeds ?? 0, display: count(beds.maintenanceBeds ?? 0, 'beds'), percent: beds.maintenancePercentage ?? 0 }
      ]
    };
  }
  if (s?.revenue) {
    const collected = s.monthlyRevenue?.[s.monthlyRevenue.length - 1]?.amount ?? 0;
    return { title: 'Collection status', subtitle: 'This month vs outstanding', centerLabel: 'pending',
      centerValue: formatInr(s.revenue.pendingAmount),
      slices: slices([['Collected', collected], ['Pending', s.revenue.pendingAmount]], formatInr) };
  }
  return null;
}

function table(data: DashboardViewData): ViewTable {
  const { summary: s, inventory: inv } = data;
  if (data.focus === 'inventory') {
    return {
      title: 'Recent purchase orders', headers: ['Order', 'Vendor', 'Items', 'DASHBOARD.STATUS'],
      rows: data.orders.map(o => [
        { text: o.poNumber || o.id }, { text: o.vendorName || '—' }, { text: String(o.items?.length ?? 0) },
        { text: titleCase(o.status), badge: o.status === 'RECEIVED' ? 'active' : 'badge-good' }
      ]),
      empty: 'No purchase orders yet.'
    };
  }
  if (!s?.serviceRequests && s?.monthlyRevenue) {
    return {
      title: 'Monthly collections', headers: ['Month', 'DASHBOARD.AMOUNT'],
      rows: [...s.monthlyRevenue].reverse().map(m => [{ text: m.label }, { text: formatInr(m.amount), css: 'tx-amount' }]),
      empty: 'No collections recorded yet.'
    };
  }
  return {
    title: 'DASHBOARD.SERVICE_REQUESTS',
    headers: ['DASHBOARD.TASK_NAME', 'DASHBOARD.PRIORITY', 'DASHBOARD.ROOM', 'DASHBOARD.STATUS'],
    rows: (s?.serviceRequests || []).slice(0, 4).map(r => [
      { text: r.taskName }, { text: r.category ? titleCase(r.category) : '-' }, { text: r.frequency || '-' },
      { text: titleCase(r.status), badge: r.status === 'IN_PROGRESS' ? 'badge-good' : 'pending' }
    ]),
    empty: 'No open service requests right now.',
    viewAll: '/core/operations/complaints',
    total: s?.complaintStats ? s.complaintStats.open + s.complaintStats.inProgress : undefined
  };
}

function charts(focus: DashboardFocus, s: DashboardSummary | null, inv: InventorySummary | null): Pick<DashboardView, 'bar' | 'line'> {
  if (focus === 'inventory') {
    const orders = inv?.purchaseOrdersByStatus || [];
    const trend = inv?.stockMovementTrend;
    return {
      bar: { title: 'Purchase orders by status', labels: orders.map(o => titleCase(o.status)),
        series: [{ label: 'Orders', data: orders.map(o => o.count) }], footer: [], hasPeriod: false },
      line: { title: 'Stock in vs out', labels: trend?.labels || [],
        series: [{ label: 'In', data: trend?.inValues || [] }, { label: 'Out', data: trend?.outValues || [] }] }
    };
  }
  const revenue = s?.revenue;
  if (!s && showsMoney(focus)) {
    return {
      bar: { title: 'Revenue collected', labels: [], series: [{ label: 'Revenue', data: [] }], footer: [], hasPeriod: true },
      line: { title: 'DASHBOARD.MONTHLY_REVENUE', labels: [], series: [{ label: 'Revenue', data: [] }] }
    };
  }
  if (revenue) {
    const best = revenue.bestMonth;
    return {
      bar: {
        title: 'Revenue collected', labels: (revenue.chart || []).map(c => c.label),
        series: [{ label: 'Revenue', data: (revenue.chart || []).map(c => c.amount) }], hasPeriod: true,
        footer: [
          { label: 'Avg / month', value: formatInr(revenue.averagePerMonth) },
          { label: 'Best month', value: best?.month ? `${best.month} - ${formatInr(best.amount)}` : '—' },
          { label: 'Pending', value: formatInr(revenue.pendingAmount), highlight: true }
        ]
      },
      line: { title: 'DASHBOARD.MONTHLY_REVENUE', labels: (s?.monthlyRevenue || []).map(m => m.label),
        series: [{ label: 'Revenue', data: (s?.monthlyRevenue || []).map(m => m.amount) }] }
    };
  }
  const stats = s?.complaintStats;
  return {
    bar: {
      title: 'Complaints by status', labels: stats ? ['Open', 'In progress', 'Resolved this month'] : [],
      series: [{ label: 'Complaints', data: stats ? [stats.open, stats.inProgress, stats.resolvedThisMonth] : [] }],
      footer: [], hasPeriod: false
    },
    line: { title: 'Complaints raised', labels: (stats?.monthly || []).map(m => m.label),
      series: [{ label: 'Complaints', data: (stats?.monthly || []).map(m => m.amount) }] }
  };
}

function feed(data: DashboardViewData): ViewTable {
  const { summary: s, inventory: inv } = data;
  if (data.focus === 'inventory') {
    return {
      title: 'Low stock alerts', headers: ['Item', 'Store', 'In stock', 'Minimum'],
      rows: (inv?.lowStockAlerts?.items || []).map(i => [
        { text: i.itemName, css: 'tx-name' }, { text: i.warehouseName || '—' },
        { text: String(i.currentQty) }, { text: String(i.minCapacity) }
      ]),
      empty: 'Nothing is below its minimum.'
    };
  }
  if (!showsMoney(data.focus) || (s && !s.revenue)) {
    return {
      title: 'Upcoming check-ins', headers: ['DASHBOARD.RESIDENT', 'DASHBOARD.ROOM', 'Bed', 'Date'],
      rows: (s?.upcomingCheckIns || []).map(c => [
        { text: c.name, css: 'tx-name' }, { text: c.roomNumber || '—' }, { text: c.bedNumber ? String(c.bedNumber) : '—' },
        { text: c.checkInDate }
      ]),
      empty: 'No upcoming check-ins.'
    };
  }
  return {
    title: 'DASHBOARD.RECENT_PAYMENTS',
    headers: ['DASHBOARD.RESIDENT', 'DASHBOARD.DESCRIPTION', 'DASHBOARD.METHOD', 'DASHBOARD.STATUS', 'DASHBOARD.AMOUNT'],
    rows: data.payments.slice(0, 4).map(p => [
      { text: p.name, css: 'tx-name' }, { text: p.type }, { text: p.scheme },
      { text: p.status, badge: p.status === 'Success' ? 'active' : 'pending' }, { text: p.amount, css: 'tx-amount' }
    ]),
    empty: 'No payments recorded yet.',
    viewAll: '/core/finance/payments'
  };
}

export function buildDashboardView(data: DashboardViewData): DashboardView {
  const { focus, inventory: inv } = data;
  // Operations work from complaints and check-ins, not collections, even though they may view billing.
  const s = data.summary && !showsMoney(focus)
    ? { ...data.summary, revenue: undefined, monthlyRevenue: undefined,
        bookingStatus: { ...data.summary.bookingStatus, overdueRentInvoices: undefined } }
    : data.summary;
  const population = s?.residentPopulation?.total;
  return {
    headline: focus === 'inventory'
      ? { label: 'Stock units', value: count(inv?.totalStockUnits) }
      : { label: 'DASHBOARD.RESIDENT_POPULATION', value: count(population) },
    donut: donut(s, inv),
    kpis: kpis(focus, s, inv),
    table: table({ ...data, summary: s }),
    ...charts(focus, s, inv),
    feed: feed({ ...data, summary: s })
  };
}
