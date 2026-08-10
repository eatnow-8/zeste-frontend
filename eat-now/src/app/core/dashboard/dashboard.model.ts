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
