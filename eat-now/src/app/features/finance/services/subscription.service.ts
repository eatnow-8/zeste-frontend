import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, delay, map, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { TokenService } from '../../../common-library/services/token.service';
import { PackageModule, SubscriptionPackage } from '../subscription-packages/subscription-packages.component';
import { APIPath } from '../../../common-library/api-enum';

export type BillingTerm = 'monthly' | 'six_months' | 'annual';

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

// ── Backend API Payload / Response Interfaces ─────────────────────────

export interface ApiPackageRequestObject {
  id?: string | null;
  packageName: string;
  packageCategory?: 'SUBSCRIPTION_PLAN' | 'WHATSAPP_ADDON' | string;
  addOnMessageCount?: number;
  addOnPrice?: number;
  packageType?: string;
  currency?: string;
  description?: string;
  planType?: string;
  active?: boolean;
  recommended?: boolean;
  privateAccess?: boolean;
  maxBedCapacityLimit?: number;
  whatsappEnabled?: boolean;
  whatsappMessagesPerBed?: number;
  minimumMonthlyBillingAmount?: number;
  perBedPriceMonthly?: number;
  perBedPrice6Months?: number;
  perBedPrice1Year?: number;
  fixedPackagePricing?: number | null;
  modulesIncluded?: string[];
}

export interface ApiPackageResponseData {
  id: string;
  packageName: string;
  packageCategory?: string;
  currency?: string;
  addOnMessageCount?: number;
  addOnPrice?: number;
  packageType?: string;
  description?: string;
  planType?: string;
  active?: boolean;
  recommended?: boolean;
  privateAccess?: boolean;
  maxBedCapacityLimit?: number;
  whatsappEnabled?: boolean;
  whatsappMessagesPerBed?: number;
  minimumMonthlyBillingAmount?: number;
  perBedPriceMonthly?: number;
  perBedPrice6Months?: number;
  perBedPrice1Year?: number;
  fixedPackagePricing?: number | null;
  modulesIncluded?: string[];
  createdAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  status: number;
}

export interface AssignSubscriptionRequestObject {
  clientId: string;
  childClientId?: string | null;
  packageId: string;
  billingCycle: 'MONTHLY' | '6MONTHS' | 'YEARLY' | 'SIX_MONTHS';
  billingStartDate: string;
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
  };
  packageName: string;
  whatsappQuota: WhatsappQuotaInfo;
}

// ── 1. List Available Plans API Interface ─────────────────────────────
export interface ApiAvailablePlan {
  packageId: string;
  packageName: string;
  billingCycle: 'MONTHLY' | 'SIX_MONTHS' | 'YEARLY' | string;
  termMonths: number;
  pricePerBedPerMonth: number;
  pricePerBedForTerm: number;
  discountPercentage: number;
  whatsappMessagesPerBed: number;
}

// ── 2. Price Quote Preview API Interface ──────────────────────────────
export interface ApiSubscriptionQuoteRequest {
  packageId: string;
  billingCycle: 'MONTHLY' | 'SIX_MONTHS' | 'YEARLY' | string;
  bedCount?: number;
}

export interface ApiSubscriptionQuoteResponseData {
  bedCount: number;
  packageId: string;
  packageName: string;
  billingCycle: string;
  pricePerBed: number;
  termMonths: number;
  monthlyAmount: number;
  totalAmount: number;
  includedMessagesPerBed: number;
  includedMessagesPerMonth: number;
  billingStartDate: string;
  billingEndDate: string;
}

// ── 3. Create Subscription Self-Service API Interface ──────────────────
export interface ApiCreateSubscriptionRequest {
  packageId: string;
  billingCycle: 'MONTHLY' | 'SIX_MONTHS' | 'YEARLY' | string;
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
  };
  payment: {
    orderId: string;
    razorpayKey: string;
    amount: number;
    currency: string;
  };
}

// ── 4. Verify Payment API Interface ───────────────────────────────────
export interface ApiVerifyPaymentRequest {
  orderId: string;
  paymentId: string;
  signature: string;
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

// ── 6. WhatsApp Add-On Interfaces ─────────────────────────────────────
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

export const PER_BED_RATES: PerBedPricingRule[] = [];

export const MINIMUM_BILLING_MONTHLY = 500;
export const WHATSAPP_MESSAGES_PER_BED = 20;

export const EXTRA_WHATSAPP_PACKS: ExtraWhatsappPack[] = [];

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

const INITIAL_PACKAGES: SubscriptionPackage[] = [];

@Injectable({ providedIn: 'root' })
export class SubscriptionService {
  private packagesSubject = new BehaviorSubject<SubscriptionPackage[]>([]);
  packages$ = this.packagesSubject.asObservable();

  private activeSubscriptionSubject = new BehaviorSubject<ActiveSubscription>({
    packageName: 'Standard WhatsApp Plan',
    planType: 'per_bed',
    billingTerm: 'annual',
    bedCapacity: 100,
    monthlyPerBedRate: 25,
    monthlyPrice: 2500,
    totalBilledAmount: 2500,
    includedWhatsappMessages: 2000,
    extraWhatsappPacks: [],
    totalWhatsappQuota: 2000,
    whatsappQuota: {
      allocated: 2000,
      used: 450,
      remaining: 1550,
      periodStart: new Date().toISOString().substring(0, 10),
      periodEnd: new Date(Date.now() + 30 * 86400000).toISOString().substring(0, 10)
    },
    startDate: new Date().toISOString(),
    status: 'active',
  });
  activeSubscription$ = this.activeSubscriptionSubject.asObservable();

  constructor(
    private http: HttpClient,
    private tokenService: TokenService
  ) {
    this.fetchPackagesFromApi().subscribe();
    this.fetchCurrentSubscriptionFromApi().subscribe();
  }

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json; charset=utf-8' });
    const token = this.tokenService.getAccessToken();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    const clientId = this.tokenService.getClientId();
    if (clientId) {
      headers = headers.set('clientId', clientId);
      headers = headers.set('clientid', clientId);
    }
    return headers;
  }

  // ── 1. List Available Plans (POST /subscriptioncore/plans/available) ──────
  fetchAvailablePlansFromApi(): Observable<ApiResponse<ApiAvailablePlan[]>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/plans/available`;
    return this.http.post<ApiResponse<ApiAvailablePlan[]>>(url, { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/plans/available error:', err);
        return of({
          success: false,
          message: 'Failed to fetch plans',
          data: [],
          status: 500
        });
      })
    );
  }

  // ── 2. Price Quote Preview (POST /subscriptioncore/subscriptions/quote) ────
  getSubscriptionQuoteFromApi(packageId: string, billingCycle: string, bedCount?: number): Observable<ApiResponse<ApiSubscriptionQuoteResponseData>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/subscriptions/quote`;
    const reqObj: ApiSubscriptionQuoteRequest = {
      packageId,
      billingCycle: billingCycle.toUpperCase()
    };
    if (bedCount && bedCount > 0) {
      reqObj.bedCount = bedCount;
    }

    return this.http.post<ApiResponse<ApiSubscriptionQuoteResponseData>>(url, { requestObject: reqObj }, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/subscriptions/quote error:', err);
        return of({
          success: false,
          message: 'Failed to generate quote',
          data: null as any,
          status: 500
        });
      })
    );
  }

  // ── 3. Create Subscription (POST /subscriptioncore/subscriptions/create) ──
  createSubscriptionSelfServiceApi(packageId: string, billingCycle: string): Observable<ApiResponse<ApiCreateSubscriptionResponseData>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/subscriptions/create`;
    const payload = {
      requestObject: {
        packageId,
        billingCycle: billingCycle.toUpperCase()
      }
    };

    return this.http.post<ApiResponse<ApiCreateSubscriptionResponseData>>(url, payload, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/subscriptions/create error:', err);
        const errorMsg = err?.error?.message || 'Failed to create subscription';
        return of({
          success: false,
          message: errorMsg,
          data: null as any,
          status: err?.status || 500
        });
      })
    );
  }

  // ── 4. Verify Payment Callback (POST /subscriptioncore/subscriptions/payments/verify) ──
  verifySubscriptionPaymentApi(orderId: string, paymentId: string, signature: string): Observable<ApiResponse<null>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/subscriptions/payments/verify`;
    const payload = {
      requestObject: {
        orderId,
        paymentId,
        signature
      }
    };

    return this.http.post<ApiResponse<null>>(url, payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchCurrentSubscriptionFromApi().subscribe();
        }
      }),
      catchError(err => {
        console.warn('API /subscriptioncore/subscriptions/payments/verify error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'Payment verification failed',
          data: null,
          status: err?.status || 500
        });
      })
    );
  }

  // ── 5. List All Subscriptions (Platform Admin) (POST /subscriptioncore/subscriptions/all) ──
  fetchAllSubscriptionsFromApi(): Observable<ApiResponse<ApiAllSubscriptionItem[]>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/subscriptions/all`;
    return this.http.post<ApiResponse<ApiAllSubscriptionItem[]>>(url, { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/subscriptions/all error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'No subscriptions found',
          data: null as any,
          status: err?.status || 200
        });
      })
    );
  }

  // ── API: List Packages (POST /subscriptioncore/packages/all) ─────────
  fetchPackagesFromApi(): Observable<SubscriptionPackage[]> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/packages/all`;
    return this.http.post<ApiResponse<ApiPackageResponseData[]>>(url, { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      map(res => {
        if (res && res.success && Array.isArray(res.data)) {
          const mapped = res.data.map(p => this.mapApiPackageToUi(p));
          this.packagesSubject.next(mapped);
          return mapped;
        }
        this.packagesSubject.next([]);
        return [];
      }),
      catchError(err => {
        console.warn('API /subscriptioncore/packages/all error:', err);
        this.packagesSubject.next([]);
        return of([]);
      })
    );
  }

  // ── API: Save Package (POST /subscriptioncore/packages/save) ──────────
  savePackageToApi(pkg: SubscriptionPackage): Observable<ApiResponse<ApiPackageResponseData>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/packages/save`;
    const payload = {
      requestObject: this.mapUiPackageToApi(pkg)
    };

    return this.http.post<ApiResponse<ApiPackageResponseData>>(url, payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchPackagesFromApi().subscribe();
        }
      }),
      catchError(err => {
        console.warn('API /subscriptioncore/packages/save error, updating local state:', err);
        this.savePackageLocal(pkg);
        return of({
          success: true,
          message: 'Package saved locally (offline mode)',
          data: this.mapUiPackageToApi(pkg) as any,
          status: 200
        });
      })
    );
  }

  // ── API: Update Package (POST /subscriptioncore/packages/update) ────────
  updatePackageToApi(pkg: SubscriptionPackage): Observable<ApiResponse<ApiPackageResponseData>> {
    const url = `${environment.apiBaseUrl}${APIPath.PACKAGE_UPDATE}`;
    const payload = {
      requestObject: this.mapUiPackageToApi(pkg)
    };

    return this.http.post<ApiResponse<ApiPackageResponseData>>(url, payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchPackagesFromApi().subscribe();
        }
      }),
      catchError(err => {
        console.warn('API /subscriptioncore/packages/update error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'Package not found — nothing to update',
          data: null as any,
          status: err?.status || 400
        });
      })
    );
  }

  // ── API: Package Inquiry (POST /subscriptioncore/packages/inquiry) ──────
  inquirePackageApi(id: string): Observable<ApiResponse<ApiPackageResponseData>> {
    const url = `${environment.apiBaseUrl}${APIPath.PACKAGE_INQUIRY}`;
    const payload = {
      requestObject: { id }
    };

    return this.http.post<ApiResponse<ApiPackageResponseData>>(url, payload, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/packages/inquiry error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'Package not found',
          data: null as any,
          status: err?.status || 404
        });
      })
    );
  }

  // ── API: Delete Package (POST /subscriptioncore/packages/delete) ────────
  deletePackageFromApi(id: string): Observable<ApiResponse<null>> {
    const url = `${environment.apiBaseUrl}${APIPath.PACKAGE_DELETE}`;
    const payload = {
      requestObject: { id }
    };

    return this.http.post<ApiResponse<null>>(url, payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchPackagesFromApi().subscribe();
        }
      }),
      catchError(err => {
        console.warn('API /subscriptioncore/packages/delete error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'Cannot delete — this package is in use.',
          data: null,
          status: err?.status || 400
        });
      })
    );
  }

  // ── API: Search Packages (POST /subscriptioncore/packages/search) ───────
  searchPackagesFromApi(searchParams: { name?: string; packageCategory?: string; planType?: string; active?: boolean }): Observable<ApiResponse<ApiPackageResponseData[]>> {
    const url = `${environment.apiBaseUrl}${APIPath.PACKAGE_SEARCH}`;
    const payload = {
      requestObject: searchParams
    };

    return this.http.post<ApiResponse<ApiPackageResponseData[]>>(url, payload, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/packages/search error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'Search failed',
          data: [],
          status: err?.status || 500
        });
      })
    );
  }

  savePackage(pkg: SubscriptionPackage): Observable<ApiResponse<ApiPackageResponseData>> {
    if (pkg.apiId || (pkg.id && typeof pkg.id === 'string' && pkg.id.length > 3)) {
      return this.updatePackageToApi(pkg);
    }
    return this.savePackageToApi(pkg);
  }

  // ── API: Assign / Renew Subscription (POST /subscriptioncore/subscriptions/assign) ──
  assignSubscriptionToApi(
    packageId: string,
    billingCycle: 'MONTHLY' | '6MONTHS' | 'YEARLY' | 'SIX_MONTHS',
    billingStartDate?: string,
    targetClientId?: string
  ): Observable<ApiResponse<AssignSubscriptionResponseData>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/subscriptions/assign`;
    const payload = {
      requestObject: {
        clientId: targetClientId || this.tokenService.getClientId(),
        childClientId: null,
        packageId: packageId,
        billingCycle: billingCycle,
        billingStartDate: billingStartDate || new Date().toISOString().substring(0, 10)
      }
    };

    return this.http.post<ApiResponse<AssignSubscriptionResponseData>>(url, payload, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success) {
          this.fetchCurrentSubscriptionFromApi(targetClientId).subscribe();
        }
      }),
      catchError(err => {
        console.warn('API /subscriptioncore/subscriptions/assign error, updating local state:', err);
        return of({
          success: true,
          message: 'Subscription assigned locally (offline mode)',
          data: {
            id: 'sub-' + Date.now(),
            clientId: targetClientId || this.tokenService.getClientId(),
            childClientId: null,
            packageId: packageId,
            billingCycle: billingCycle,
            billingStartDate: billingStartDate || new Date().toISOString().substring(0, 10),
            billingEndDate: new Date(Date.now() + 30 * 86400000).toISOString().substring(0, 10),
            status: 'ACTIVE',
            billableBedCount: 100,
            cycleAmount: 2500,
            whatsappMonthlyQuota: 2000
          },
          status: 200
        });
      })
    );
  }

  // ── API: Get Current Subscription + Quota (POST /subscriptioncore/subscriptions/current) ──
  fetchCurrentSubscriptionFromApi(targetClientId?: string, targetChildClientId?: string): Observable<ApiResponse<CurrentSubscriptionResponseData>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/subscriptions/current`;
    const reqBody = targetClientId
      ? { requestObject: { clientId: targetClientId, childClientId: targetChildClientId || null } }
      : { requestObject: {} };

    return this.http.post<ApiResponse<CurrentSubscriptionResponseData>>(url, reqBody, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res && res.success && res.data) {
          const subData = res.data.subscription;
          const defaultAllocated = subData?.whatsappMonthlyQuota || (subData?.billableBedCount ? subData.billableBedCount * 20 : 2000);
          const quotaData = res.data.whatsappQuota || {
            allocated: defaultAllocated,
            used: 0,
            remaining: defaultAllocated,
            periodStart: subData?.billingStartDate,
            periodEnd: subData?.billingEndDate
          };

          let term: BillingTerm = 'monthly';
          if (subData?.billingCycle === 'YEARLY' || subData?.billingCycle === 'annual') term = 'annual';
          else if (subData?.billingCycle === '6MONTHS' || subData?.billingCycle === 'SIX_MONTHS' || subData?.billingCycle === 'six_months') term = 'six_months';

          const activeSub: ActiveSubscription = {
            apiSubscriptionId: subData?.id,
            clientId: subData?.clientId,
            childClientId: subData?.childClientId,
            packageId: subData?.packageId,
            packageName: res.data.packageName || 'Standard WhatsApp Plan',
            planType: 'per_bed',
            billingTerm: term,
            bedCapacity: subData?.billableBedCount || 100,
            monthlyPerBedRate: subData?.cycleAmount && subData?.billableBedCount ? (subData.cycleAmount / subData.billableBedCount) : 25,
            monthlyPrice: subData?.cycleAmount || 2500,
            totalBilledAmount: subData?.cycleAmount || 2500,
            includedWhatsappMessages: quotaData?.allocated || subData?.whatsappMonthlyQuota || 2000,
            totalWhatsappQuota: quotaData?.allocated || subData?.whatsappMonthlyQuota || 2000,
            whatsappQuota: quotaData,
            startDate: subData?.billingStartDate || new Date().toISOString(),
            nextBillingDate: subData?.billingEndDate,
            status: (subData?.status || 'active').toLowerCase()
          };

          this.activeSubscriptionSubject.next(activeSub);
        }
      }),
      catchError(err => {
        console.warn('API /subscriptioncore/subscriptions/current error, retaining current state:', err);
        return of({
          success: false,
          message: 'Failed to fetch active subscription',
          data: null as any,
          status: 500
        });
      })
    );
  }

  // ── 6. List Available WhatsApp Add-On Packs (POST /subscriptioncore/packages/addons/available) ──
  fetchAvailableAddonPacksFromApi(): Observable<ApiResponse<ApiWhatsappAddonPack[]>> {
    const url = `${environment.apiBaseUrl}${APIPath.WHATSAPP_ADDONS_AVAILABLE}`;
    return this.http.post<ApiResponse<ApiWhatsappAddonPack[]>>(url, { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/packages/addons/available error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'No WhatsApp add-on packs are currently available',
          data: null as any,
          status: err?.status || 200
        });
      })
    );
  }

  // ── 7. Purchase WhatsApp Add-On Pack (POST /subscriptioncore/packages/addons/purchase) ──
  purchaseAddonPackApi(packageId: string): Observable<ApiResponse<ApiAddonPurchaseResponseData>> {
    const url = `${environment.apiBaseUrl}${APIPath.WHATSAPP_ADDONS_PURCHASE}`;
    const payload = {
      requestObject: {
        packageId
      }
    };

    return this.http.post<ApiResponse<ApiAddonPurchaseResponseData>>(url, payload, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/packages/addons/purchase error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'Failed to purchase WhatsApp add-on pack',
          data: null as any,
          status: err?.status || 500
        });
      })
    );
  }

  // ── 8. Create / Save WhatsApp Add-On Pack (POST /subscriptioncore/packages/save - WHATSAPP_ADDON) ──
  saveAddonPackageApi(packageName: string, messageCount: number, price: number, active: boolean = true): Observable<ApiResponse<ApiPackageResponseData>> {
    const url = `${environment.apiBaseUrl}/subscriptioncore/packages/save`;
    const payload = {
      requestObject: {
        packageName,
        packageCategory: 'WHATSAPP_ADDON',
        currency: 'INR',
        addOnMessageCount: messageCount,
        addOnPrice: price,
        active
      }
    };

    return this.http.post<ApiResponse<ApiPackageResponseData>>(url, payload, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /subscriptioncore/packages/save (WHATSAPP_ADDON) error:', err);
        return of({
          success: false,
          message: err?.error?.message || 'Failed to save WhatsApp add-on pack',
          data: null as any,
          status: err?.status || 500
        });
      })
    );
  }

  // ── Mappings ─────────────────────────────────────────────────────────────

  mapApiPackageToUi(apiPkg: ApiPackageResponseData): SubscriptionPackage {
    const isPaid = (apiPkg.planType || '').toUpperCase() === 'PAID';
    const modulesIncluded = apiPkg.modulesIncluded || [];

    const allModules: PackageModule[] = [
      { key: 'hostel', label: 'Hostel Management', included: true },
      { key: 'branches', label: 'Branches Management', included: true },
      { key: 'rooms', label: 'Room & Bed Allocation', included: true },
      { key: 'staff', label: 'Staff Management', included: true },
      { key: 'tenants', label: 'Tenant Management', included: true },
      { key: 'fees', label: 'Fees & Invoicing', included: true },
      { key: 'expenses', label: 'Expenses Management', included: modulesIncluded.includes('EXPENSES') },
      { key: 'online-pay', label: 'Online Payments', included: true },
      { key: 'announcements', label: 'Notice & Announcements', included: true },
      { key: 'complaints', label: 'Complaints & Support', included: true },
      { key: 'tenant-mobile-app', label: 'Tenant Mobile App Access', included: true },
      { key: 'visitors', label: 'Visitor Log', included: modulesIncluded.includes('VISITORS') },
      { key: 'maintenance', label: 'Maintenance Tickets', included: modulesIncluded.includes('MAINTENANCE') },
      { key: 'mess', label: 'Mess / Canteen', included: modulesIncluded.includes('MESS') },
      { key: 'inventory', label: 'Inventory Control', included: modulesIncluded.includes('INVENTORY') },
      { key: 'purchase-orders', label: 'Purchase Orders & Vendors', included: modulesIncluded.includes('PURCHASE_ORDERS') },
      { key: 'communication', label: 'Communication Templates', included: modulesIncluded.includes('COMMUNICATION') },
      { key: 'notifications', label: 'Notifications Center', included: true },
      { key: 'whatsapp-notifications', label: 'WhatsApp Notifications', included: apiPkg.whatsappEnabled ?? true },
      { key: 'uam', label: 'IAM & Access Control', included: modulesIncluded.includes('UAM') },
      { key: 'reports', label: 'Reports & Analytics', included: true },
      { key: 'payment-integrations', label: 'Payment Integrations', included: true },
      { key: 'sms-integrations', label: 'SMS Integrations', included: modulesIncluded.includes('SMS') },
    ];

    return {
      id: apiPkg.id || 'pkg-' + Math.floor(Math.random() * 1000),
      apiId: apiPkg.id,
      name: apiPkg.packageName,
      description: apiPkg.description || '',
      planType: isPaid ? 'paid' : 'free',
      packageType: (apiPkg.packageType || 'STANDARD').toLowerCase(),
      currency: (apiPkg.currency || 'INR') as any,
      monthlyPrice: apiPkg.perBedPriceMonthly || apiPkg.fixedPackagePricing || 0,
      annualPrice: apiPkg.perBedPrice1Year || 0,
      perBedPriceMonthly: apiPkg.perBedPriceMonthly || 25,
      perBedPriceSixMonths: apiPkg.perBedPrice6Months || 22,
      perBedPriceAnnual: apiPkg.perBedPrice1Year || 20,
      minMonthlyBilling: apiPkg.minimumMonthlyBillingAmount || 500,
      maxBeds: apiPkg.maxBedCapacityLimit || 500,
      whatsappQuotaPerBed: apiPkg.whatsappMessagesPerBed || 20,
      trialDays: 14,
      recommended: apiPkg.recommended ?? false,
      isPrivate: apiPkg.privateAccess ?? false,
      isActive: apiPkg.active ?? true,
      isDefault: false,
      modules: allModules
    };
  }

  mapUiPackageToApi(uiPkg: SubscriptionPackage): ApiPackageRequestObject {
    const activeModules = (uiPkg.modules || [])
      .filter(m => m.included)
      .map(m => m.key.toUpperCase().replace(/-/g, '_'));

    return {
      id: uiPkg.apiId || (typeof uiPkg.id === 'string' && uiPkg.id.length > 3 ? uiPkg.id : null),
      packageName: uiPkg.name,
      packageCategory: uiPkg.packageCategory || 'SUBSCRIPTION_PLAN',
      packageType: (uiPkg.packageType || 'STANDARD').toUpperCase(),
      currency: uiPkg.currency || 'INR',
      description: uiPkg.description || '',
      planType: uiPkg.planType === 'paid' ? 'PAID' : 'FREE',
      active: uiPkg.isActive ?? true,
      recommended: uiPkg.recommended ?? false,
      privateAccess: uiPkg.isPrivate ?? false,
      maxBedCapacityLimit: uiPkg.maxBeds || 500,
      whatsappEnabled: true,
      whatsappMessagesPerBed: uiPkg.whatsappQuotaPerBed || 20,
      minimumMonthlyBillingAmount: uiPkg.minMonthlyBilling || 500,
      perBedPriceMonthly: uiPkg.perBedPriceMonthly || 25,
      perBedPrice6Months: uiPkg.perBedPriceSixMonths || 22,
      perBedPrice1Year: uiPkg.perBedPriceAnnual || 20,
      fixedPackagePricing: uiPkg.monthlyPrice || null,
      addOnMessageCount: uiPkg.addOnMessageCount ? Number(uiPkg.addOnMessageCount) : undefined,
      addOnPrice: uiPkg.addOnPrice ? Number(uiPkg.addOnPrice) : undefined,
      modulesIncluded: activeModules.length > 0 ? activeModules : ['WHATSAPP_NOTIFICATIONS']
    };
  }

  // ── Existing Helpers ─────────────────────────────────────────────────────

  getPackages(): SubscriptionPackage[] {
    return this.packagesSubject.value;
  }

  getActiveSubscription(): ActiveSubscription {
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

  private savePackageLocal(pkg: SubscriptionPackage): void {
    const current = [...this.packagesSubject.value];
    const idx = current.findIndex(p => p.id === pkg.id || p.apiId === pkg.apiId);
    if (idx >= 0) {
      current[idx] = { ...pkg };
    } else {
      current.push({ ...pkg });
    }
    this.packagesSubject.next(current);
  }

  deletePackage(id: number | string): void {
    this.packagesSubject.next(this.packagesSubject.value.filter(p => p.id !== id));
  }

  upgradePerBedSubscription(bedCapacity: number, term: BillingTerm, selectedPackageId?: string): Observable<{ success: boolean }> {
    const cycle = term === 'annual' ? 'YEARLY' : term === 'six_months' ? 'SIX_MONTHS' : 'MONTHLY';
    const pkgId = selectedPackageId || (this.packagesSubject.value[0]?.apiId || '66f1default');

    return this.assignSubscriptionToApi(pkgId, cycle).pipe(
      map(res => ({ success: res.success }))
    );
  }

  purchaseExtraWhatsappPack(pack: ExtraWhatsappPack): Observable<{ success: boolean }> {
    const currentSub = { ...this.activeSubscriptionSubject.value };
    const packs = [...(currentSub.extraWhatsappPacks || []), pack];
    const extraSum = packs.reduce((sum, p) => sum + p.messages, 0);

    currentSub.extraWhatsappPacks = packs;
    currentSub.totalWhatsappQuota = currentSub.includedWhatsappMessages + extraSum;

    this.activeSubscriptionSubject.next(currentSub);
    return of({ success: true }).pipe(delay(600));
  }

  upgradeSubscription(packageId: number | string, billingCycle: 'monthly' | 'annual'): Observable<{ success: boolean }> {
    return this.upgradePerBedSubscription(100, billingCycle === 'annual' ? 'annual' : 'monthly', String(packageId));
  }
}
