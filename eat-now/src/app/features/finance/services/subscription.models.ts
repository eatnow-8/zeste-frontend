/**
 * Typed models for the subscription usage / status / platform-admin endpoints
 * (spec: Subscription.md, Platform_plans.md). subscriptioncore uses the
 * `{ requestObject }` envelope and answers `{ success, message, data, status }`.
 */

/** Lifecycle of a TenantSubscription. GRACE = plan ended, 7 days to renew before the Free downgrade. */
export type SubscriptionStatus = 'PENDING' | 'ACTIVE' | 'GRACE' | 'EXPIRED' | 'CANCELLED' | string;

export const SUBSCRIPTION_STATUSES: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'GRACE', label: 'Grace period' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'CANCELLED', label: 'Cancelled' }
];

/** Days after the plan end date during which paid features stay on (then downgrade to Free). */
export const GRACE_PERIOD_DAYS = 7;
/** The banner shows when the plan ends within this many days. */
export const EXPIRY_WARNING_DAYS = 7;

export interface SubscriptionEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  status: number;
}

export interface PagedRecords<T> {
  records: T[];
  totalCount: number;
  page: number;
  size: number;
}

/** TenantSubscription document (subscriptions/list, assign, extend, cancel). */
export interface TenantSubscription {
  id: string;
  clientId: string;
  childClientId?: string | null;
  packageId: string;
  billingCycle?: string | null;
  billingStartDate?: string | null;
  billingEndDate?: string | null;
  status: SubscriptionStatus;
  billableBedCount?: number | null;
  cycleAmount?: number | null;
  whatsappMonthlyQuota?: number | null;
  expiredAt?: string | null;
  lastReminderSentAt?: string | null;
  previousPackageId?: string | null;
  graceUntil?: string | null;
  scheduledPackageId?: string | null;
  scheduledBillingCycle?: string | null;
  scheduledStartDate?: string | null;
  scheduledBillableBedCount?: number | null;
  scheduledWhatsappMonthlyQuota?: number | null;
  scheduledCycleAmount?: number | null;
  cancelAtPeriodEnd?: boolean | null;
  adminNote?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Normalised plan status used by the My plan page and the banner. */
export interface PlanStatusInfo {
  packageName: string;
  status: SubscriptionStatus;
  isFree: boolean;
  billingEndDate: string | null;
  graceUntil: string | null;
  /** Whole days until billingEndDate (ACTIVE) or graceUntil (GRACE); null when unknown. */
  daysLeft: number | null;
  scheduledStartDate: string | null;
  cancelAtPeriodEnd: boolean;
}

/** One usage meter (used vs plan limit). limit null = unlimited, 0 = not included. */
export interface UsageMeter {
  key: 'beds' | 'branches' | 'emails' | 'sms' | 'whatsapp' | 'storage';
  label: string;
  icon: string;
  used: number;
  limit: number | null;
  unit?: string;
  /** used / limit in percent (0 when unlimited). */
  percent: number;
  level: 'ok' | 'warn' | 'danger';
}

export interface SubscriptionUsageView {
  plan: PlanStatusInfo | null;
  meters: UsageMeter[];
  modules: string[];
}

// ── Platform admin requests ───────────────────────────────────────────

export interface SubscriptionListFilter {
  status?: string | null;
  expiringWithinDays?: number | null;
  /** Assumed server filter (not in the spec); also applied client-side on the page. */
  packageId?: string | null;
  /** Assumed server filter (not in the spec); also applied client-side on the page. */
  search?: string | null;
  page: number;
  size: number;
}

export interface ExtendSubscriptionRequest {
  clientId: string;
  days?: number;
  /** yyyy-MM-dd */
  endDate?: string;
  reason?: string;
}

export interface CancelSubscriptionRequest {
  clientId: string;
  atPeriodEnd: boolean;
  reason?: string;
}

/** One payment a hostel owner made to Zeste (plan or message pack). */
export interface PlatformTransaction {
  id: string;
  clientId: string;
  childClientId?: string | null;
  amount: number;
  currency?: string | null;
  status: 'INITIATED' | 'SUCCESS' | 'FAILED' | 'EXPIRED';
  kind: 'PLAN' | 'ADDON';
  changeType?: string | null;
  planPackageId?: string | null;
  billingCycle?: string | null;
  addOnPackageId?: string | null;
  invoiceNumber?: string | null;
  gatewayPaymentId?: string | null;
  failureReason?: string | null;
  note?: string | null;
  createdAt: string;
  paidAt?: string | null;
}

export interface RevenueSummaryRequest {
  /** yyyy-MM-dd */
  startDate: string;
  /** yyyy-MM-dd */
  endDate: string;
}

export interface RevenueSummary {
  amount: number;
  subscriptionAmount: number;
  addOnAmount: number;
  currency: string;
  transactionCount: number;
}

/** Minimal hostel row (zestecore onboarding/all) used to show hostel names. */
export interface HostelRef {
  clientId: string;
  childClientId?: string | null;
  parentClientId?: string | null;
  hostelName: string;
  city?: string;
}

/** Formats a Date as yyyy-MM-dd in local time. */
export function toIsoDate(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Whole days from today (local) to an ISO date; negative when past. */
export function daysUntil(iso?: string | null): number | null {
  if (!iso) return null;
  const datePart = iso.substring(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86400000);
}

/** Global status-pill class (styles/_tables.scss) for a subscription status. */
export function subscriptionStatusClass(status?: string | null): string {
  switch ((status || '').toUpperCase()) {
    case 'ACTIVE': return 'status-active';
    case 'GRACE': return 'status-pending';
    case 'PENDING': return 'status-open';
    case 'EXPIRED': return 'status-error';
    default: return 'status-inactive';
  }
}

/** Human label for a subscription status. */
export function subscriptionStatusLabel(status?: string | null): string {
  const found = SUBSCRIPTION_STATUSES.find(s => s.value === (status || '').toUpperCase());
  return found ? found.label : (status || '-');
}
