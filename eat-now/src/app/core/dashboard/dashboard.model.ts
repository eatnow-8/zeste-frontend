export type DashboardPeriod = 'WEEK' | 'MONTH' | '6M' | 'YEAR';

export interface DashboardChartPoint {
  label: string;
  amount: number;
}

export interface DashboardSummary {
  residentPopulation?: {
    total: number;
    /** Residents at the end of each of the last months, oldest first (amount = headcount). */
    monthlyTrend?: { label: string; amount: number }[];
  };
  bedOccupancy?: {
    totalBeds: number;
    occupiedBeds: number;
    reservedBeds: number;
    vacantBeds: number;
    occupiedPercentage: number;
    reservedPercentage: number;
    vacantPercentage: number;
  };
  bookingStatus: {
    activeResidents?: number | null;
    pendingCheckIn?: number | null;
    overdueRentInvoices?: number | null;
    totalCapacity?: number | null;
  };
  serviceRequests?: {
    taskName: string;
    category: string | null;
    frequency: string | null;
    status: string;
  }[];
  revenue?: {
    period: DashboardPeriod;
    totalCollected: number;
    averagePerMonth: number;
    bestMonth: { month: string; amount: number } | null;
    pendingAmount: number;
    monthExpense?: number;
    chart: DashboardChartPoint[];
  };
  monthlyRevenue?: DashboardChartPoint[];
  complaintStats?: { open: number; inProgress: number; resolvedThisMonth: number; monthly: DashboardChartPoint[] };
  staffCount?: number | null;
  policeVerificationPending?: number | null;
  upcomingCheckIns?: { name: string; roomNumber: string | null; bedNumber: number | null; checkInDate: string }[];
}

export interface RecentPayment {
  resident: string;
  description: string;
  paymentMethod: string;
  status: string;
  amount: number;
  paymentDate: string;
}

// ── CEO / Executive Dashboard API Interfaces ─────────────────────────

export interface ExecutiveSummaryResponse {
  period?: { type: string; startDate: string; endDate: string };
  revenue?: { amount: number; currency: string };
  revenueYtd?: { amount: number; currency: string };
  occupancyRate?: { percentage: number };
  activeBranches?: { count: number };
  netProfitMargin?: { percentage: number };
  saasSubscriptionRevenue?: { amount: number; currency: string; status: string };
  revenueByBranch?: {
    branchId?: string;
    clientId?: string;
    branchName: string;
    location?: string;
    revenue: number;
    currency?: string;
    percentageContribution?: number;
    rank?: number;
  }[];
  topPerformingHostels?: {
    hostelId?: string;
    clientId?: string;
    hostelName: string;
    location?: string;
    occupancyRate: number;
    revenue: number;
    currency?: string;
    growthPercentage: number;
    rank?: number;
    performanceStatus?: string;
  }[];
  revenueVsTarget?: {
    period: string;
    startDate?: string;
    endDate?: string;
    revenue: number;
    currency?: string;
    target: number;
    targetStatus?: string;
    variance?: number;
    variancePercentage?: number;
  }[];
  ytdRevenueVsTarget?: {
    period: string;
    revenue: number;
    target: number;
    currency?: string;
  }[];
}

export interface ExecutiveTransactionsResponse {
  items: {
    id?: string;
    branchName?: string;
    hostelName?: string;
    name?: string;
    type?: string;
    scheme?: string;
    status?: string;
    amount?: number | string;
    transactionDate?: string;
  }[];
  totalCount: number;
  page: number;
  size: number;
}

// ── Inventory roles: POST /api/v1/inv/dashboard/summary ───────────────
export interface InventorySummary {
  totalItems: number;
  totalStockUnits: number;
  lowStockCount: number;
  pendingPurchaseOrders: number;
  activeSuppliers: number;
  itemsByCategory?: { category: string; itemCount: number }[];
  purchaseOrdersByStatus?: { status: string; count: number }[];
  stockMovementTrend?: { labels: string[]; inValues: number[]; outValues: number[] };
  lowStockAlerts?: { items: { itemName: string; warehouseName?: string; currentQty: number; minCapacity: number }[] };
}

export interface InventoryOrder {
  id: string;
  poNumber?: string;
  vendorName?: string;
  items?: unknown[];
  status: string;
}
