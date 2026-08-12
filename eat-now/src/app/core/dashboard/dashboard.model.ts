export type DashboardPeriod = 'WEEK' | 'MONTH' | '6M' | 'YEAR';

export interface DashboardChartPoint {
  label: string;
  amount: number;
}

export interface DashboardSummary {
  residentPopulation: {
    total: number;
  };
  bedOccupancy: {
    totalBeds: number;
    occupiedBeds: number;
    reservedBeds: number;
    vacantBeds: number;
    occupiedPercentage: number;
    reservedPercentage: number;
    vacantPercentage: number;
  };
  bookingStatus: {
    activeResidents: number;
    pendingCheckIn: number;
    overdueRentInvoices: number;
    totalCapacity: number;
  };
  serviceRequests: {
    taskName: string;
    category: string | null;
    frequency: string | null;
    status: string;
  }[];
  revenue: {
    period: DashboardPeriod;
    totalCollected: number;
    averagePerMonth: number;
    bestMonth: { month: string; amount: number } | null;
    pendingAmount: number;
    chart: DashboardChartPoint[];
  };
  monthlyRevenue: DashboardChartPoint[];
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
