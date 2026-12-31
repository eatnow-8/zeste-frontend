import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, Subject, of } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { TokenService } from '../../../common-library/services/token.service';
import { LoginService } from '../../../auth/login.service';
import { PackageModule, SubscriptionPackage } from '../subscription-packages/subscription-packages.component';
import { APIPath } from '../../../common-library/api-enum';
import { ApiService } from '../../../common-library/services/api.service';
import {
  CancelSubscriptionRequest,
  ExtendSubscriptionRequest,
  HostelRef,
  PagedRecords,
  PlatformTransaction,
  PlanStatusInfo,
  RevenueSummary,
  RevenueSummaryRequest,
  SubscriptionEnvelope,
  SubscriptionListFilter,
  SubscriptionUsageView,
  TenantSubscription,
  UsageMeter,
  daysUntil
} from './subscription.models';

export type BillingTerm = 'monthly' | 'six_months' | 'annual';

/** Backend billing cycles (SubscriptionEnums.BillingCycle). */
export type ApiBillingCycle = 'MONTHLY' | 'SIX_MONTHS' | 'YEARLY';

/** Backend package categories (SubscriptionEnums.PackageCategory). */
export type ApiPackageCategory = 'SUBSCRIPTION_PLAN' | 'WHATSAPP_ADDON' | 'SMS_ADDON';

export interface PerBedPricingRule {
  term: BillingTerm;
  label: string;
  pricePerBedMonthly: number;
  months: number;
  discountText: string;
}

export interface ExtraWhatsappPack {
  id: string;
  name: string;
  messages: number;
  price: number;
}

export interface WhatsappQuotaInfo {
  allocated: number;
  used: number;
  remaining: number;
  periodStart?: string;
  periodEnd?: string;
}

export interface ActiveSubscription {
  apiSubscriptionId?: string;
  clientId?: string;
  childClientId?: string | null;
  packageId?: number | string;
  packageName: string;
  planType: 'per_bed' | 'fixed' | 'free';
  billingTerm: BillingTerm;
  bedCapacity: number;
  monthlyPerBedRate: number;
  monthlyPrice: number;
  totalBilledAmount: number;
  includedWhatsappMessages: number;
  extraWhatsappPacks?: ExtraWhatsappPack[];
  totalWhatsappQuota?: number;
  whatsappQuota?: WhatsappQuotaInfo;
  startDate: string;
  nextBillingDate?: string;
  status: 'active' | 'trial' | 'expired' | 'cancelled' | 'pending' | string;
}

/**
 * Plan modules beyond the always-included core (SubscriptionEnums.MODULE_*).
 * These keys are sent as-is in Package.modulesIncluded.
 */
export const PLAN_MODULES: ReadonlyArray<{ key: string; label: string; screens: string[] }> = [
  {
    key: 'INVENTORY', label: 'Inventory',
    screens: ['Inventory dashboard', 'Warehouses', 'Item types', 'Items', 'Vendors', 'Vendor mapping', 'Stock level',
      'Out of stock', 'Purchase orders', 'Partial orders', 'Leftover orders', 'Stock movement', 'Stock batches',
      'Room assets', 'Inventory reports', 'Vendor portal']
  },
  { key: 'ADVANCED_REPORTS', label: 'Advanced Reports', screens: ['Reports', 'Saved and scheduled reports', 'Excel and PDF download'] }
];

/** Still known to the server, but hostel owners have no such screens: never shown, and dropped when a plan is saved. */
export const RETIRED_MODULES: ReadonlyArray<string> = ['WEBHOOKS', 'CUSTOM_TEMPLATES'];

/** Always part of every plan, so shown but not editable. Keep in step with the sidebar menu. */
export const CORE_MODULES: ReadonlyArray<{ label: string; screens: string[] }> = [
  { label: 'Rooms and beds', screens: ['Rooms', 'Property config', 'Room changes', 'Hostel details'] },
  { label: 'Tenants', screens: ['Tenants', 'Check-outs and reservations', 'Police verification'] },
  { label: 'Money', screens: ['Transactions', 'Fee ledger', 'Expenses', 'Billing history', 'Payment setup'] },
  { label: 'Daily work', screens: ['Menu schedule', 'Announcements', 'Complaints', 'Staff'] },
  { label: 'Access and records', screens: ['Dashboard', 'Users', 'Roles', 'Audit logs'] },
  { label: 'Tenant app', screens: ['Pay rent', 'Menu', 'Announcements', 'Complaints', 'Room change'] }
];

/** Hostel features an owner can switch on (zestecore FeatureKeys). Used when the server's checklist can't be loaded. */
export const HOSTEL_FEATURES: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'UTILITY_BILLING', label: 'Electricity and water billing' },
  { key: 'AGREEMENTS', label: 'Rent agreements' },
  { key: 'VISITORS', label: 'Visitors and gate pass' },
  { key: 'MESS_ATTENDANCE', label: 'Mess opt-in and attendance' },
  { key: 'ENQUIRIES', label: 'Enquiries and waitlist' },
  { key: 'HOUSEKEEPING', label: 'Housekeeping and maintenance' },
  { key: 'STAFF_ATTENDANCE', label: 'Staff attendance and payroll' },
  { key: 'GST_INVOICES', label: 'GST rent invoices' },
  { key: 'FEEDBACK', label: 'Resident feedback and referrals' },
  { key: 'REMINDERS', label: 'Automatic dues reminders' },
  { key: 'ROOM_RULES', label: 'Gender and room-type rules' }
];

// ── Backend API Payload / Response Interfaces ─────────────────────────

/**
 * Exactly the fields of the backend Package model. subscriptioncore converts requestObject
 * with strict Jackson, so no other field may be sent. Null limits mean "unlimited".
 */
export interface ApiPackageRequestObject {
  id?: string | null;
  packageName: string;
  packageCategory?: ApiPackageCategory | string;
  addOnMessageCount?: number | null;
  addOnPrice?: number | null;
  addOnValidityMonths?: number | null;
  packageType?: string | null;
  currency?: string;
  description?: string;
  planType?: string | null;
  active?: boolean;
  recommended?: boolean;
  privateAccess?: boolean;
  defaultFree?: boolean;
  maxBedCapacityLimit?: number | null;
  maxBranches?: number | null;
  storageLimitMb?: number | null;
  emailsPerMonth?: number | null;
  smsPerBedPerMonth?: number | null;
  whatsappEnabled?: boolean;
  whatsappMessagesPerBed?: number | null;
  minimumMonthlyBillingAmount?: number | null;
  perBedPriceMonthly?: number | null;
  perBedPrice6Months?: number | null;
  perBedPrice1Year?: number | null;
  fixedPackagePricing?: number | null;
  modulesIncluded?: string[];
  /** Hostel feature keys; null on an older plan means every hostel feature. */
  features?: string[] | null;
}

export interface PlanFeatureOptions {
  modules: { key: string; label: string }[];
  features: { key: string; label: string }[];
}

export interface ApiPackageResponseData extends ApiPackageRequestObject {
  id: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  status: number;
}

export interface AssignSubscriptionRequestObject {
  clientId: string;
  packageId: string;
  billingCycle: ApiBillingCycle;
  billingStartDate?: string;
}

export interface AssignSubscriptionResponseData {
  id: string;
  clientId: string;
  childClientId?: string | null;
  packageId: string;
  billingCycle: string;
  billingStartDate: string;
  billingEndDate?: string;
  status: string;
  billableBedCount: number;
  cycleAmount: number;
  whatsappMonthlyQuota: number;
}

export interface CurrentSubscriptionResponseData {
  subscription: {
    id: string;
    clientId: string;
    childClientId?: string | null;
    packageId: string;
    billingCycle: string;
    billingStartDate?: string;
    billingEndDate?: string;
    status: string;
    billableBedCount: number;
    cycleAmount: number;
    whatsappMonthlyQuota: number;
    graceUntil?: string | null;
    scheduledStartDate?: string | null;
    cancelAtPeriodEnd?: boolean | null;
  } | null;
  packageName: string;
  whatsappQuota: WhatsappQuotaInfo | null;
}

// ── 1. List Available Plans API Interface ─────────────────────────────
export interface ApiAvailablePlan {
  packageId: string;
  packageName: string;
  billingCycle: ApiBillingCycle | string;
  termMonths: number;
  pricePerBedPerMonth: number;
  pricePerBedForTerm: number;
  discountPercentage: number;
  whatsappMessagesPerBed: number | null;
  /** Extra module keys the plan includes. */
  modules?: string[] | null;
  /** Hostel feature keys the plan includes; null on an older plan. */
  features?: string[] | null;
}

// ── 2. Price Quote Preview API Interface ──────────────────────────────
export interface ApiSubscriptionQuoteRequest {
  packageId: string;
  billingCycle: ApiBillingCycle | string;
  bedCount?: number;
  /** Add-on packs bought with the plan (at most 5, each once). */
  addOnPackageIds?: string[];
}

export interface ApiQuoteAddOn {
  packageId: string;
  packageName: string;
  messageCount: number;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
}

export type ApiChangeType = 'NEW' | 'RENEWAL' | 'UPGRADE' | 'DOWNGRADE';

export interface ApiSubscriptionQuoteResponseData {
  bedCount: number;
  packageId: string;
  packageName: string;
  billingCycle: string;
  pricePerBed: number;
  termMonths: number;
  monthlyAmount: number;
  totalAmount: number;
  includedMessagesPerBed: number | null;
  includedMessagesPerMonth: number | null;
  billingStartDate: string;
  billingEndDate: string;
  /** Unused-days credit from the running plan (upgrades only). */
  creditAmount: number;
  gstRate: number;
  gstAmount: number;
  /** What Razorpay will actually charge: totalAmount - creditAmount + GST. */
  payableAmount: number;
  changeType: ApiChangeType | string;
  /** One line per add-on pack in the cart. */
  addOns?: ApiQuoteAddOn[];
  /** Plan plus add-ons with GST: what the single payment charges. */
  cartTotal?: number;
}

// ── 3. Create Subscription Self-Service API Interface ──────────────────
export interface ApiCreateSubscriptionRequest {
  packageId: string;
  billingCycle: ApiBillingCycle | string;
  addOnPackageIds?: string[];
}

export interface ApiPaymentInitiation {
  orderId: string;
  razorpayKey: string;
  amount: number;
  currency: string;
}

export interface ApiCreateSubscriptionResponseData {
  subscription: {
    id: string;
    clientId: string;
    childClientId?: string | null;
    packageId: string;
    billingCycle: string;
    billingStartDate: string;
    billingEndDate: string;
    status: 'PENDING' | 'ACTIVE' | string;
    billableBedCount: number;
    cycleAmount: number;
    whatsappMonthlyQuota: number;
    /** Set for a downgrade: the new plan starts at the end of the current term. */
    scheduledStartDate?: string | null;
  };
  /** Null when the change was fully covered by credit and applied immediately (nothing to pay). */
  payment: ApiPaymentInitiation | null;
}

// ── 4. Verify Payment API Interface ───────────────────────────────────
export interface ApiVerifyPaymentRequest {
  orderId: string;
  paymentId: string;
  signature: string;
}

/** SUCCESS = captured and applied; PENDING = authorised, the webhook will confirm the capture. */
export interface ApiVerifyPaymentResponseData {
  status: 'SUCCESS' | 'PENDING' | string;
}

// ── 5. List All Subscriptions (Platform Admin) Interface ─────────────
export interface ApiAllSubscriptionItem {
  id: string;
  clientId: string;
  childClientId?: string | null;
  packageId: string;
  billingCycle?: string | null;
  billingStartDate?: string;
  billingEndDate?: string | null;
  status: string;
  billableBedCount: number;
  cycleAmount: number;
  whatsappMonthlyQuota: number;
  expiredAt?: string | null;
  lastReminderSentAt?: string | null;
  previousPackageId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

// ── 6. Add-On Pack Interfaces ─────────────────────────────────────────
export interface ApiWhatsappAddonPack {
  packageId: string;
  packageName: string;
  messageCount: number;
  price: number;
  currency: string;
}

export interface ApiAddonPurchaseResponseData {
  orderId: string;
  razorpayKey: string;
  amount: number;
  currency: string;
}

// ── 7. Invoices (POST /subscriptioncore/invoices/list) ────────────────
export interface ApiSubscriptionInvoice {
  id: string;
  subscriptionId?: string | null;
  clientId: string;
  amount: number;
  currency?: string;
  status: 'INITIATED' | 'SUCCESS' | 'FAILED' | 'EXPIRED' | string;
  gatewayPaymentId?: string | null;
  addOnPackageId?: string | null;
  addOnMessageCount?: number | null;
  planPackageId?: string | null;
  planBillingCycle?: string | null;
  baseAmount?: number | null;
  creditAmount?: number | null;
  gstRate?: number | null;
  gstAmount?: number | null;
  /** NEW, RENEWAL, UPGRADE, DOWNGRADE, MANUAL, ADDON. */
  changeType?: string | null;
  planStartDate?: string | null;
  invoiceNumber: string;
  note?: string | null;
  createdAt?: string;
  paidAt?: string | null;
}

export const PER_BED_RATES: PerBedPricingRule[] = [];

export const MINIMUM_BILLING_MONTHLY = 500;
export const WHATSAPP_MESSAGES_PER_BED = 20;

export const WHATSAPP_USAGE_BREAKDOWN = [
  { type: 'Before Due Reminders', count: 3, note: '3 messages per tenant' },
  { type: 'Due Date Reminder', count: 1, note: '1 message per tenant' },
  { type: 'After Due Reminders', count: 3, note: '3 messages (recommended safe limit)' },
  { type: 'Payment Confirmation / Invoice', count: 1, note: '1 message per tenant' },
  { type: 'Announcements (Weekly 2)', count: 8, note: '8 messages per tenant' },
  { type: 'Complaint Update / Alert', count: 1, note: '1 message per tenant' },
  { type: 'Buffer / Extra System Notifications', count: 3, note: '3 messages per tenant' }
];

export const ALL_INCLUDED_FEATURES = [
  'Property/Floor/Room Configuration',
  'Bed Allocation & Tenant Management',
  'Staff Onboarding & Role Management',
  'Complaints & Helpdesk Module',
  'Announcements & Notices Module',
  'Rent Collection & Due Management',
  'Payment Tracking & Gateway Integration',
  'Invoice Generation & WhatsApp Invoice Sending',
  'Tenant Mobile App Access',
  'Multi-Branch Support (As per customer plan)'
];

/** Empty input -> null (backend: null = unlimited / not set); otherwise a number. */
function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

export function termToCycle(term: BillingTerm): ApiBillingCycle {
  return term === 'annual' ? 'YEARLY' : term === 'six_months' ? 'SIX_MONTHS' : 'MONTHLY';
}

export function cycleToTerm(cycle?: string | null): BillingTerm {
  const c = (cycle || '').toUpperCase();
  if (c === 'YEARLY') return 'annual';
  if (c === 'SIX_MONTHS') return 'six_months';
  return 'monthly';
}

@Injectable({ providedIn: 'root' })
export class SubscriptionService {
  private packagesSubject = new BehaviorSubject<SubscriptionPackage[]>([]);
  packages$ = this.packagesSubject.asObservable();

  /** Null until /subscriptions/current has answered (no mock defaults). */
  private activeSubscriptionSubject = new BehaviorSubject<ActiveSubscription | null>(null);
  activeSubscription$ = this.activeSubscriptionSubject.asObservable();

  constructor(
    private http: HttpClient,
    private tokenService: TokenService,
    private loginService: LoginService,
    private apiService: ApiService
  ) {
    // Nothing is fetched here: /packages/all is CEO-only, and each screen loads what it needs.
  }

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json; charset=utf-8' });
    const token = this.tokenService.getAccessToken();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  private url(path: APIPath): string {
    return `${environment.apiBaseUrl}${path}`;
  }

  private failure<T>(err: any, fallback: string, data: T): Observable<ApiResponse<T>> {
    return of({
      success: false,
      message: err?.error?.message || fallback,
      data,
      status: err?.status || 500
    });
  }

  // ── 1. List Available Plans (POST /subscriptioncore/plans/available) — any authenticated user ──
  fetchAvailablePlansFromApi(): Observable<ApiResponse<ApiAvailablePlan[]>> {
    return this.http.post<ApiResponse<ApiAvailablePlan[]>>(this.url(APIPath.PLANS_AVAILABLE), { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiAvailablePlan[]>(err, 'Failed to fetch plans', []))
    );
  }

  // ── 2. Price Quote Preview (POST /subscriptioncore/subscriptions/quote) ────
  /** Without bedCount the backend uses the real bed count, i.e. the amount that will actually be charged. */
  getSubscriptionQuoteFromApi(packageId: string, billingCycle: string, bedCount?: number, addOnPackageIds: string[] = []): Observable<ApiResponse<ApiSubscriptionQuoteResponseData>> {
    const reqObj: ApiSubscriptionQuoteRequest = {
      packageId,
      billingCycle: billingCycle.toUpperCase()
    };
    if (bedCount && bedCount > 0) {
      reqObj.bedCount = bedCount;
    }
    if (addOnPackageIds.length) reqObj.addOnPackageIds = addOnPackageIds;

    return this.http.post<ApiResponse<ApiSubscriptionQuoteResponseData>>(this.url(APIPath.SUBSCRIPTION_QUOTE), { requestObject: reqObj }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiSubscriptionQuoteResponseData>(err, 'Failed to generate quote', null as any))
    );
  }

  // ── 3. Create Subscription (POST /subscriptioncore/subscriptions/create) ──
  createSubscriptionSelfServiceApi(packageId: string, billingCycle: string, addOnPackageIds: string[] = []): Observable<ApiResponse<ApiCreateSubscriptionResponseData>> {
    const payload: { requestObject: ApiCreateSubscriptionRequest } = {
      requestObject: {
        packageId,
        billingCycle: billingCycle.toUpperCase(),
        ...(addOnPackageIds.length ? { addOnPackageIds } : {})
      }
    };

    return this.http.post<ApiResponse<ApiCreateSubscriptionResponseData>>(this.url(APIPath.SUBSCRIPTION_CREATE), payload, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiCreateSubscriptionResponseData>(err, 'Failed to create subscription', null as any))
    );
  }

  // ── 4. Verify Payment Callback (POST /subscriptioncore/subscriptions/payments/verify) ──
  verifySubscriptionPaymentApi(orderId: string, paymentId: string, signature: string): Observable<ApiResponse<ApiVerifyPaymentResponseData | null>> {
    const payload: { requestObject: ApiVerifyPaymentRequest } = {
      requestObject: { orderId, paymentId, signature }
    };

    return this.http.post<ApiResponse<ApiVerifyPaymentResponseData | null>>(this.url(APIPath.SUBSCRIPTION_VERIFY), payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.invalidatePlanStatus();
          this.fetchCurrentSubscriptionFromApi().subscribe();
        }
      }),
      catchError(err => this.failure<ApiVerifyPaymentResponseData | null>(err, 'Payment verification failed', null))
    );
  }

  // ── 5. List All Subscriptions (Platform Admin) (POST /subscriptioncore/subscriptions/all) ──
  fetchAllSubscriptionsFromApi(): Observable<ApiResponse<ApiAllSubscriptionItem[]>> {
    return this.http.post<ApiResponse<ApiAllSubscriptionItem[]>>(this.url(APIPath.SUBSCRIPTION_ALL), { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiAllSubscriptionItem[]>(err, 'No subscriptions found', null as any))
    );
  }

  // ── API: List Packages (POST /subscriptioncore/packages/all) — CEO (platform) only ─────────
  /** Errors on a failed call, so a screen can tell "could not load" from "no packages". */
  fetchPackagesFromApi(): Observable<SubscriptionPackage[]> {
    if (!this.loginService.hasRole('CEO')) {
      // Owners use /plans/available; calling /packages/all would always be rejected.
      this.packagesSubject.next([]);
      return of([]);
    }
    return this.http.post<ApiResponse<ApiPackageResponseData[]>>(this.url(APIPath.PACKAGE_ALL), { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      map(res => {
        if (!res?.success || !Array.isArray(res.data)) throw new Error(res?.message || 'Failed to load packages');
        const mapped = res.data.map(p => this.mapApiPackageToUi(p));
        this.packagesSubject.next(mapped);
        return mapped;
      })
    );
  }

  // ── API: checklist of modules and hostel features for the plan form (CEO only) ──
  planFeatureOptions(): Observable<ApiResponse<PlanFeatureOptions>> {
    return this.http.post<ApiResponse<PlanFeatureOptions>>(this.url(APIPath.PACKAGE_FEATURES_LIST), { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<PlanFeatureOptions>(err, 'Could not load the feature list', null as any))
    );
  }

  // ── API: Save Package (POST /subscriptioncore/packages/save) ──────────
  savePackageToApi(pkg: SubscriptionPackage): Observable<ApiResponse<ApiPackageResponseData>> {
    const payload = { requestObject: this.mapUiPackageToApi(pkg) };

    return this.http.post<ApiResponse<ApiPackageResponseData>>(this.url(APIPath.PACKAGE_SAVE), payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchPackagesFromApi().subscribe({ error: () => undefined });
        }
      }),
      catchError(err => this.failure<ApiPackageResponseData>(err, 'Failed to save package', null as any))
    );
  }

  // ── API: Update Package (POST /subscriptioncore/packages/update) ────────
  /** The backend replaces the whole document, so every field must be sent (null = unlimited / not set). */
  updatePackageToApi(pkg: SubscriptionPackage): Observable<ApiResponse<ApiPackageResponseData>> {
    const payload = { requestObject: this.mapUiPackageToApi(pkg) };

    return this.http.post<ApiResponse<ApiPackageResponseData>>(this.url(APIPath.PACKAGE_UPDATE), payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchPackagesFromApi().subscribe({ error: () => undefined });
        }
      }),
      catchError(err => this.failure<ApiPackageResponseData>(err, 'Package not found — nothing to update', null as any))
    );
  }

  // ── API: Package Inquiry (POST /subscriptioncore/packages/inquiry) ──────
  inquirePackageApi(id: string): Observable<ApiResponse<ApiPackageResponseData>> {
    return this.http.post<ApiResponse<ApiPackageResponseData>>(this.url(APIPath.PACKAGE_INQUIRY), { requestObject: { id } }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiPackageResponseData>(err, 'Package not found', null as any))
    );
  }

  // ── API: Delete Package (POST /subscriptioncore/packages/delete) ────────
  deletePackageFromApi(id: string): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(this.url(APIPath.PACKAGE_DELETE), { requestObject: { id } }, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchPackagesFromApi().subscribe({ error: () => undefined });
        }
      }),
      catchError(err => this.failure<null>(err, 'Cannot delete — this package is in use.', null))
    );
  }

  // ── API: Search Packages (POST /subscriptioncore/packages/search) ───────
  searchPackagesFromApi(searchParams: { name?: string; packageCategory?: string; planType?: string; active?: boolean }): Observable<ApiResponse<ApiPackageResponseData[]>> {
    return this.http.post<ApiResponse<ApiPackageResponseData[]>>(this.url(APIPath.PACKAGE_SEARCH), { requestObject: searchParams }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiPackageResponseData[]>(err, 'Search failed', []))
    );
  }

  savePackage(pkg: SubscriptionPackage): Observable<ApiResponse<ApiPackageResponseData>> {
    return pkg.apiId ? this.updatePackageToApi(pkg) : this.savePackageToApi(pkg);
  }

  // ── API: Assign / Renew Subscription (POST /subscriptioncore/subscriptions/assign) — CEO only ──
  assignSubscriptionToApi(
    packageId: string,
    billingCycle: ApiBillingCycle,
    targetClientId: string,
    billingStartDate?: string
  ): Observable<ApiResponse<AssignSubscriptionResponseData>> {
    const requestObject: AssignSubscriptionRequestObject = {
      clientId: targetClientId,
      packageId,
      billingCycle
    };
    if (billingStartDate) {
      requestObject.billingStartDate = billingStartDate;
    }

    return this.http.post<ApiResponse<AssignSubscriptionResponseData>>(this.url(APIPath.SUBSCRIPTION_ASSIGN), { requestObject }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<AssignSubscriptionResponseData>(err, 'Failed to assign subscription', null as any))
    );
  }

  // ── API: Get Current Subscription + Quota (POST /subscriptioncore/subscriptions/current) ──
  fetchCurrentSubscriptionFromApi(targetClientId?: string, targetChildClientId?: string): Observable<ApiResponse<CurrentSubscriptionResponseData>> {
    const reqBody = targetClientId
      ? { requestObject: { clientId: targetClientId, childClientId: targetChildClientId || null } }
      : { requestObject: {} };

    return this.http.post<ApiResponse<CurrentSubscriptionResponseData>>(this.url(APIPath.SUBSCRIPTION_CURRENT), reqBody, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success && res.data) {
          const subData = res.data.subscription;
          const quotaData = res.data.whatsappQuota || undefined;
          const beds = subData?.billableBedCount || 0;
          const cycleAmount = subData?.cycleAmount || 0;
          const term = cycleToTerm(subData?.billingCycle);
          const months = term === 'annual' ? 12 : term === 'six_months' ? 6 : 1;
          const allocated = quotaData?.allocated ?? subData?.whatsappMonthlyQuota ?? 0;

          const activeSub: ActiveSubscription = {
            apiSubscriptionId: subData?.id,
            clientId: subData?.clientId,
            childClientId: subData?.childClientId,
            packageId: subData?.packageId,
            packageName: res.data.packageName || (subData ? 'Subscription' : 'Free plan'),
            planType: subData ? 'per_bed' : 'free',
            billingTerm: term,
            bedCapacity: beds,
            monthlyPerBedRate: beds ? (cycleAmount / months) / beds : 0,
            monthlyPrice: cycleAmount / months,
            totalBilledAmount: cycleAmount,
            includedWhatsappMessages: allocated,
            totalWhatsappQuota: allocated,
            whatsappQuota: quotaData,
            startDate: subData?.billingStartDate || '',
            nextBillingDate: subData?.billingEndDate,
            status: (subData?.status || (subData ? 'pending' : 'active')).toLowerCase()
          };

          this.activeSubscriptionSubject.next(activeSub);
          this.planStatusCache = { token: this.tokenService.getAccessToken(), obs: of(this.toPlanStatus(res.data)) };
        }
      }),
      catchError(err => this.failure<CurrentSubscriptionResponseData>(err, 'Failed to fetch active subscription', null as any))
    );
  }

  // ── 6. List Available Add-On Packs (POST /subscriptioncore/packages/addons/available) ──
  fetchAvailableAddonPacksFromApi(): Observable<ApiResponse<ApiWhatsappAddonPack[]>> {
    return this.http.post<ApiResponse<ApiWhatsappAddonPack[]>>(this.url(APIPath.WHATSAPP_ADDONS_AVAILABLE), { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiWhatsappAddonPack[]>(err, 'No add-on packs are currently available', null as any))
    );
  }

  // ── 7. Purchase Add-On Pack (POST /subscriptioncore/packages/addons/purchase) ──
  purchaseAddonPackApi(packageId: string): Observable<ApiResponse<ApiAddonPurchaseResponseData>> {
    return this.http.post<ApiResponse<ApiAddonPurchaseResponseData>>(this.url(APIPath.WHATSAPP_ADDONS_PURCHASE), { requestObject: { packageId } }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiAddonPurchaseResponseData>(err, 'Failed to purchase add-on pack', null as any))
    );
  }

  // ── 8. Invoices (POST /subscriptioncore/invoices/list, /download) ──
  fetchInvoicesFromApi(): Observable<ApiResponse<ApiSubscriptionInvoice[]>> {
    return this.http.post<ApiResponse<ApiSubscriptionInvoice[]>>(this.url(APIPath.SUBSCRIPTION_INVOICES_LIST), { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => this.failure<ApiSubscriptionInvoice[]>(err, 'Failed to load invoices', []))
    );
  }

  /** The invoice PDF (GST invoice with CGST/SGST lines). */
  downloadInvoicePdf(txnId: string): Observable<Blob> {
    return this.http.post(this.url(APIPath.SUBSCRIPTION_INVOICE_DOWNLOAD), { requestObject: { txnId } }, {
      headers: this.getHeaders().set('Accept', 'application/pdf'),
      responseType: 'blob'
    });
  }

  // ── 9. Plan status (cached once per session) ──────────────────────────
  /** Cache of the silent subscriptions/current call, keyed by the access token (a new login refetches). */
  private planStatusCache: { token: string | null; obs: Observable<PlanStatusInfo | null> } | null = null;
  private planStatusChangedSubject = new Subject<void>();
  /** Emits after a purchase / plan change so cached consumers (banner) reload. */
  planStatusChanged$ = this.planStatusChangedSubject.asObservable();

  /** Plan status for banners: one silent subscriptions/current call per session (shareReplay). */
  getPlanStatus$(): Observable<PlanStatusInfo | null> {
    const token = this.tokenService.getAccessToken();
    if (this.planStatusCache && this.planStatusCache.token === token) {
      return this.planStatusCache.obs;
    }
    const obs = this.apiService
      .doPost<SubscriptionEnvelope<CurrentSubscriptionResponseData | null>>(APIPath.SUBSCRIPTION_CURRENT, { requestObject: {} }, true)
      .pipe(
        map(res => (res && res.success ? this.toPlanStatus(res.data) : null)),
        catchError(() => of(null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    this.planStatusCache = { token, obs };
    return obs;
  }

  /** Drop the cached plan status (call after a purchase or plan change). */
  invalidatePlanStatus(): void {
    this.planStatusCache = null;
    this.planStatusChangedSubject.next();
  }

  /** Normalises subscriptions/current (or the plan part of subscriptions/usage) into PlanStatusInfo. */
  toPlanStatus(data: unknown): PlanStatusInfo | null {
    if (!data || typeof data !== 'object') return null;
    const d = data as Record<string, any>;
    const sub: Record<string, any> | null = d['subscription'] && typeof d['subscription'] === 'object'
      ? d['subscription']
      : (d['status'] && d['packageId'] ? d : null);
    const pkg: Record<string, any> = (d['package'] || d['plan'] || {}) as Record<string, any>;
    const status = String(sub?.['status'] || d['status'] || 'ACTIVE').toUpperCase();
    const billingEndDate: string | null = sub?.['billingEndDate'] || d['billingEndDate'] || null;
    const graceUntil: string | null = sub?.['graceUntil'] || d['graceUntil'] || null;
    const planType = String(pkg['planType'] || d['planType'] || '').toUpperCase();
    const isFree = !sub || planType === 'FREE' || pkg['defaultFree'] === true;
    const packageName = d['packageName'] || pkg['packageName'] || (isFree ? 'Free plan' : 'Subscription');
    const daysLeft = status === 'GRACE' ? daysUntil(graceUntil) : (isFree ? null : daysUntil(billingEndDate));
    return {
      packageName,
      status,
      isFree,
      billingEndDate,
      graceUntil,
      daysLeft,
      scheduledStartDate: sub?.['scheduledStartDate'] || null,
      cancelAtPeriodEnd: !!sub?.['cancelAtPeriodEnd']
    };
  }

  // ── 10. Usage (POST /subscriptioncore/subscriptions/usage) ────────────
  getUsage(clientId?: string, silent = false): Observable<SubscriptionUsageView | null> {
    const requestObject = clientId ? { clientId } : {};
    return this.apiService
      .doPost<SubscriptionEnvelope<Record<string, any> | null>>(APIPath.SUBSCRIPTION_USAGE, { requestObject })
      .pipe(map(res => {
        if (!res || !res.success) {
          if (!silent) this.apiService.openSnackBar(res?.message || 'Failed to load plan usage', 'ERROR');
          return null;
        }
        return this.toUsageView(res.data || {});
      }));
  }

  /**
   * The usage payload is not fully specified ("beds, branches, storage and email / SMS / WhatsApp
   * used and left this month"), so the mapper accepts flat keys, nested {used, limit, left} objects,
   * and `usage` / `limits` / `plan` sub-objects.
   */
  private toUsageView(d: Record<string, any>): SubscriptionUsageView {
    const usage = (d['usage'] || {}) as Record<string, any>;
    const limits = (d['limits'] || {}) as Record<string, any>;
    const plan = (d['package'] || d['plan'] || {}) as Record<string, any>;
    const usedSrc = [usage, d];
    const limitSrc = [limits, plan, d];

    const isNum = (v: unknown): v is number => typeof v === 'number' && !isNaN(v);
    const pick = (srcs: Record<string, any>[], keys: string[]): number | null | undefined => {
      for (const s of srcs) {
        for (const k of keys) {
          if (k in s && (s[k] === null || isNum(s[k]))) return s[k];
        }
      }
      return undefined;
    };
    const nested = (keys: string[]): Record<string, any> | null => {
      for (const s of [usage, d]) {
        for (const k of keys) {
          if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) return s[k];
        }
      }
      return null;
    };

    const build = (
      key: UsageMeter['key'], label: string, icon: string,
      nestedKeys: string[], usedKeys: string[], limitKeys: string[], leftKeys: string[], unit?: string
    ): UsageMeter | null => {
      const n = nested(nestedKeys);
      let used: unknown = n ? (n['used'] ?? n['count'] ?? n['current']) : pick(usedSrc, usedKeys);
      let limit: unknown = n ? (n['limit'] ?? n['allocated'] ?? n['max'] ?? n['quota']) : pick(limitSrc, limitKeys);
      const left: unknown = n ? (n['left'] ?? n['remaining']) : pick(usedSrc, leftKeys);
      if (n && limit === undefined && !isNum(left)) {
        limit = pick(limitSrc, limitKeys);
      }
      if (used === undefined && limit === undefined && left === undefined) return null;
      if (!isNum(used) && isNum(limit) && isNum(left)) used = Math.max(0, limit - left);
      if (limit === undefined && isNum(used) && isNum(left)) limit = used + left;
      const u = isNum(used) ? used : 0;
      const l = isNum(limit) ? limit : null;
      const percent = l === null ? 0 : (l > 0 ? Math.round((u / l) * 100) : (u > 0 ? 100 : 0));
      const level: UsageMeter['level'] = l === null ? 'ok' : percent >= 100 ? 'danger' : percent >= 80 ? 'warn' : 'ok';
      return { key, label, icon, used: u, limit: l, unit, percent, level };
    };

    const meters = [
      build('beds', 'Beds', 'bi-door-open', ['beds', 'bed'],
        ['bedsUsed', 'usedBeds', 'bedCount', 'currentBeds', 'beds'],
        ['bedLimit', 'bedsLimit', 'maxBeds', 'maxBedCapacityLimit'], ['bedsLeft', 'bedsRemaining']),
      build('branches', 'Branches', 'bi-diagram-3', ['branches', 'branch'],
        ['branchesUsed', 'usedBranches', 'branchCount', 'branches'],
        ['branchLimit', 'branchesLimit', 'maxBranches'], ['branchesLeft', 'branchesRemaining']),
      build('emails', 'Emails this month', 'bi-envelope', ['emails', 'email'],
        ['emailsUsed', 'emailUsed', 'emailsSent'],
        ['emailLimit', 'emailsLimit', 'emailsPerMonth', 'emailQuota'], ['emailsLeft', 'emailsRemaining', 'emailLeft']),
      build('sms', 'SMS credits', 'bi-chat-left-text', ['sms'],
        ['smsUsed', 'smsSent'],
        ['smsLimit', 'smsQuota', 'smsMonthlyQuota', 'smsAllocated'], ['smsLeft', 'smsRemaining']),
      build('whatsapp', 'WhatsApp credits', 'bi-whatsapp', ['whatsapp', 'whatsappQuota'],
        ['whatsappUsed', 'whatsappSent'],
        ['whatsappLimit', 'whatsappMonthlyQuota', 'whatsappAllocated'], ['whatsappLeft', 'whatsappRemaining']),
      build('storage', 'Document storage', 'bi-hdd', ['storage'],
        ['storageUsedMb', 'storageMbUsed', 'storageUsed'],
        ['storageLimitMb', 'storageLimit'], ['storageLeftMb', 'storageRemainingMb'], 'MB')
    ].filter((m): m is UsageMeter => !!m);

    const modules: string[] = Array.isArray(d['modules']) ? d['modules']
      : Array.isArray(d['modulesIncluded']) ? d['modulesIncluded']
      : Array.isArray(plan['modulesIncluded']) ? plan['modulesIncluded'] : [];

    return { plan: this.toPlanStatus(d), meters, modules };
  }

  // ── 11. Platform admin: list / assign / extend / cancel / revenue ─────
  /** POST /subscriptioncore/subscriptions/list — status, expiringWithinDays, paging inside requestObject. */
  listSubscriptions(filter: SubscriptionListFilter): Observable<SubscriptionEnvelope<PagedRecords<TenantSubscription>>> {
    const requestObject: Record<string, unknown> = { page: filter.page, size: Math.min(filter.size, 500) };
    if (filter.status) requestObject['status'] = filter.status;
    if (filter.expiringWithinDays) requestObject['expiringWithinDays'] = filter.expiringWithinDays;
    if (filter.packageId) requestObject['packageId'] = filter.packageId;
    if (filter.search) requestObject['search'] = filter.search;
    return this.apiService.doPost<SubscriptionEnvelope<PagedRecords<TenantSubscription> | TenantSubscription[] | null>>(
      APIPath.SUBSCRIPTION_LIST, { requestObject }
    ).pipe(map(res => {
      const raw = res?.data;
      const paged: PagedRecords<TenantSubscription> = Array.isArray(raw)
        ? { records: raw, totalCount: raw.length, page: filter.page, size: filter.size }
        : { records: raw?.records || [], totalCount: raw?.totalCount ?? 0, page: raw?.page ?? filter.page, size: raw?.size ?? filter.size };
      return { success: !!res?.success, message: res?.message || '', status: res?.status ?? 0, data: paged };
    }));
  }

  /** POST /subscriptioncore/subscriptions/assign — give a hostel a plan without payment. */
  assignSubscription(req: AssignSubscriptionRequestObject): Observable<SubscriptionEnvelope<TenantSubscription | null>> {
    const requestObject: AssignSubscriptionRequestObject = {
      clientId: req.clientId, packageId: req.packageId, billingCycle: req.billingCycle
    };
    if (req.billingStartDate) requestObject.billingStartDate = req.billingStartDate;
    return this.apiService.doPost<SubscriptionEnvelope<TenantSubscription | null>>(APIPath.SUBSCRIPTION_ASSIGN, { requestObject });
  }

  extendSubscription(req: ExtendSubscriptionRequest): Observable<SubscriptionEnvelope<TenantSubscription | null>> {
    return this.apiService.doPost<SubscriptionEnvelope<TenantSubscription | null>>(APIPath.SUBSCRIPTION_EXTEND, { requestObject: req });
  }

  cancelSubscription(req: CancelSubscriptionRequest): Observable<SubscriptionEnvelope<TenantSubscription | null>> {
    return this.apiService.doPost<SubscriptionEnvelope<TenantSubscription | null>>(APIPath.SUBSCRIPTION_CANCEL, { requestObject: req });
  }

  getRevenueSummary(req: RevenueSummaryRequest): Observable<SubscriptionEnvelope<RevenueSummary | null>> {
    return this.apiService.doPost<SubscriptionEnvelope<RevenueSummary | null>>(APIPath.SUBSCRIPTION_REVENUE_SUMMARY, { requestObject: req });
  }

  /** POST /subscriptioncore/revenue/transactions: the payments behind the revenue total (CEO only). */
  getPlatformTransactions(req: { startDate: string; endDate: string; status?: string; clientId?: string; page: number; size: number }):
    Observable<SubscriptionEnvelope<PagedRecords<PlatformTransaction> | null>> {
    return this.apiService.doPost<SubscriptionEnvelope<PagedRecords<PlatformTransaction> | null>>(
      APIPath.SUBSCRIPTION_REVENUE_TRANSACTIONS, { requestObject: req });
  }

  /** Hostel names for the platform list (zestecore onboarding/all, first 500, silent). */
  getHostelRefs(): Observable<HostelRef[]> {
    return this.apiService
      .doPost<SubscriptionEnvelope<PagedRecords<HostelRef> | HostelRef[] | null>>(APIPath.CLIENT_ONBOARDING_GET_ALL, { requestObject: { page: 0, size: 500 } }, true)
      .pipe(
        map(res => {
          if (!res?.success || !res.data) return [];
          return Array.isArray(res.data) ? res.data : (res.data.records || []);
        }),
        catchError(() => of([] as HostelRef[]))
      );
  }

  /** Subscription plans (not add-ons) for platform pickers. CEO only. */
  getPlanPackages(): Observable<SubscriptionPackage[]> {
    return this.fetchPackagesFromApi().pipe(
      map(list => list.filter(p => (p.packageCategory || 'SUBSCRIPTION_PLAN') === 'SUBSCRIPTION_PLAN')),
      catchError(() => of([] as SubscriptionPackage[]))
    );
  }

  // ── Mappings ─────────────────────────────────────────────────────────────

  mapApiPackageToUi(apiPkg: ApiPackageResponseData): SubscriptionPackage {
    const isPaid = (apiPkg.planType || '').toUpperCase() === 'PAID';
    const included = (apiPkg.modulesIncluded || []).filter(k => !RETIRED_MODULES.includes(k));

    const modules: PackageModule[] = PLAN_MODULES.map(m => ({ key: m.key, label: m.label, included: included.includes(m.key) }));
    // Keep any module key the backend has that this UI does not know, so an update does not drop it.
    included
      .filter(k => !PLAN_MODULES.some(m => m.key === k))
      .forEach(k => modules.push({ key: k, label: k, included: true }));

    const flat = apiPkg.fixedPackagePricing !== null && apiPkg.fixedPackagePricing !== undefined;

    return {
      id: apiPkg.id,
      apiId: apiPkg.id,
      name: apiPkg.packageName,
      packageCategory: apiPkg.packageCategory || 'SUBSCRIPTION_PLAN',
      addOnMessageCount: apiPkg.addOnMessageCount ?? null,
      addOnPrice: apiPkg.addOnPrice ?? null,
      addOnValidityMonths: apiPkg.addOnValidityMonths ?? null,
      description: apiPkg.description || '',
      planType: isPaid ? 'paid' : 'free',
      packageType: (apiPkg.packageType || 'STANDARD').toLowerCase(),
      currency: apiPkg.currency || 'INR',
      pricingMode: flat ? 'flat' : 'per_bed',
      monthlyPrice: apiPkg.fixedPackagePricing ?? null,
      perBedPriceMonthly: apiPkg.perBedPriceMonthly ?? null,
      perBedPriceSixMonths: apiPkg.perBedPrice6Months ?? null,
      perBedPriceAnnual: apiPkg.perBedPrice1Year ?? null,
      minMonthlyBilling: apiPkg.minimumMonthlyBillingAmount ?? null,
      maxBeds: apiPkg.maxBedCapacityLimit ?? null,
      maxBranches: apiPkg.maxBranches ?? null,
      storageLimitMb: apiPkg.storageLimitMb ?? null,
      emailsPerMonth: apiPkg.emailsPerMonth ?? null,
      smsPerBedPerMonth: apiPkg.smsPerBedPerMonth ?? null,
      whatsappEnabled: apiPkg.whatsappEnabled ?? false,
      whatsappQuotaPerBed: apiPkg.whatsappMessagesPerBed ?? null,
      recommended: apiPkg.recommended ?? false,
      isPrivate: apiPkg.privateAccess ?? false,
      isActive: apiPkg.active ?? false,
      isDefault: apiPkg.defaultFree ?? false,
      modules,
      featureKeys: apiPkg.features ?? null,
      features: (apiPkg.features ?? []).map(k => ({ key: k, label: HOSTEL_FEATURES.find(f => f.key === k)?.label ?? k, included: true }))
    };
  }

  /** Builds exactly the backend Package fields. Null limits stay null (= unlimited). */
  mapUiPackageToApi(uiPkg: SubscriptionPackage): ApiPackageRequestObject {
    const category = uiPkg.packageCategory || 'SUBSCRIPTION_PLAN';
    const base: ApiPackageRequestObject = {
      id: uiPkg.apiId || null,
      packageName: uiPkg.name,
      packageCategory: category,
      currency: uiPkg.currency || 'INR',
      description: uiPkg.description || '',
      active: uiPkg.isActive ?? true,
      recommended: uiPkg.recommended ?? false,
      privateAccess: uiPkg.isPrivate ?? false
    };

    if (category === 'WHATSAPP_ADDON' || category === 'SMS_ADDON') {
      return {
        ...base,
        addOnMessageCount: numOrNull(uiPkg.addOnMessageCount),
        addOnPrice: numOrNull(uiPkg.addOnPrice),
        addOnValidityMonths: numOrNull(uiPkg.addOnValidityMonths)
      };
    }

    const isPaid = uiPkg.planType === 'paid';
    const flat = isPaid && uiPkg.pricingMode === 'flat';
    const waPerBed = numOrNull(uiPkg.whatsappQuotaPerBed);

    return {
      ...base,
      packageType: (uiPkg.packageType || 'STANDARD').toUpperCase(),
      planType: isPaid ? 'PAID' : 'FREE',
      defaultFree: !isPaid && (uiPkg.isDefault ?? false),
      maxBedCapacityLimit: numOrNull(uiPkg.maxBeds),
      maxBranches: numOrNull(uiPkg.maxBranches),
      storageLimitMb: numOrNull(uiPkg.storageLimitMb),
      emailsPerMonth: numOrNull(uiPkg.emailsPerMonth),
      smsPerBedPerMonth: numOrNull(uiPkg.smsPerBedPerMonth),
      whatsappEnabled: (waPerBed ?? 0) > 0,
      whatsappMessagesPerBed: waPerBed,
      minimumMonthlyBillingAmount: isPaid ? numOrNull(uiPkg.minMonthlyBilling) : null,
      // Flat plans: fixedPackagePricing is the whole monthly price and overrides per-bed pricing.
      fixedPackagePricing: flat ? numOrNull(uiPkg.monthlyPrice) : null,
      perBedPriceMonthly: isPaid && !flat ? numOrNull(uiPkg.perBedPriceMonthly) : null,
      perBedPrice6Months: isPaid && !flat ? numOrNull(uiPkg.perBedPriceSixMonths) : null,
      perBedPrice1Year: isPaid && !flat ? numOrNull(uiPkg.perBedPriceAnnual) : null,
      modulesIncluded: (uiPkg.modules || []).filter(m => m.included).map(m => m.key),
      // Always send the full list (empty = none); the backend refuses unknown keys.
      // A package that was only listed (not edited in the form) re-sends its stored keys; an older plan with none stays unset.
      features: uiPkg.features ? uiPkg.features.filter(m => m.included).map(m => m.key) : (uiPkg.featureKeys ?? undefined)
    };
  }

  // ── Existing Helpers ─────────────────────────────────────────────────────

  getPackages(): SubscriptionPackage[] {
    return this.packagesSubject.value;
  }

  getActiveSubscription(): ActiveSubscription | null {
    return this.activeSubscriptionSubject.value;
  }

  calculatePerBedPrice(bedCount: number, term: BillingTerm) {
    const beds = Math.max(25, bedCount || 25);
    const defaultRule: PerBedPricingRule = {
      term: term,
      label: term === 'annual' ? '1 Year Plan (Best Offer)' : term === 'six_months' ? '6 Months Plan' : 'Monthly Plan',
      pricePerBedMonthly: term === 'annual' ? 20 : term === 'six_months' ? 22 : 25,
      months: term === 'annual' ? 12 : term === 'six_months' ? 6 : 1,
      discountText: term === 'annual' ? 'Save 20%' : term === 'six_months' ? 'Save ~12%' : 'Standard pricing'
    };
    const rule = PER_BED_RATES.find(r => r.term === term) || PER_BED_RATES[0] || defaultRule;
    const pricePerBedMonthly = rule.pricePerBedMonthly || 20;
    const months = rule.months || 1;
    const rawMonthly = beds * pricePerBedMonthly;
    const isMinRuleApplied = rawMonthly < MINIMUM_BILLING_MONTHLY;
    const effectiveMonthly = Math.max(MINIMUM_BILLING_MONTHLY, rawMonthly);
    const totalBilled = effectiveMonthly * months;
    const whatsappQuota = beds * WHATSAPP_MESSAGES_PER_BED;

    return {
      rule,
      bedCount: beds,
      pricePerBedMonthly,
      rawMonthly,
      isMinRuleApplied,
      effectiveMonthly,
      totalBilled,
      months,
      whatsappQuota
    };
  }
}
