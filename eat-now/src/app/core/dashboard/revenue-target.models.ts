/** Monthly revenue target (zestecore RevenueTarget). Amounts in rupees. */
export interface RevenueTarget {
  id: string;
  /** First day of the target month, yyyy-MM-dd. */
  periodStart: string;
  periodEnd?: string | null;
  targetAmount: number;
  currency?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** Body of POST /dashboard/targets/set (RevenueTargetSetRequest). */
export interface RevenueTargetSetRequest {
  /** Target month, yyyy-MM. */
  month: string;
  targetAmount: number;
  currency?: string;
}

export interface RevenueTargetListResponse {
  records: RevenueTarget[];
  totalCount?: number;
  page?: number;
  size?: number;
}

/** One row of the dashboard "Revenue targets" card. */
export interface RevenueTargetRow {
  /** yyyy-MM */
  month: string;
  label: string;
  target: number | null;
  actual: number | null;
  /** actual / target in percent, null when either is missing. */
  progress: number | null;
}
