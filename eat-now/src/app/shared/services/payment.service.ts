import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { ApiService } from '../../common-library/services/api.service';
import { TokenService } from '../../common-library/services/token.service';
import { PreferenceType } from '../../common-library/services/preference.service';
import { APIPath } from '../../common-library/api-enum';
import { Observable } from 'rxjs';
import { PaymentItem, PaymentResponse, SinglePaymentResponse } from '../../features/finance/finance.model';
import { ApiResponse } from '../../common-library/models/api-response.model';

declare var Razorpay: any;

/** Mirrors zestecore model LateFeeConfig: a flat amount per day after the grace days, optionally capped. */
export interface LateFeeRule {
    enabled: boolean;
    /** Rupees per day. */
    perDay: number;
    graceDays: number;
    /** Rupees; 0 = no cap. */
    maxAmount: number;
}

/** POST /payments/summary: this month's collection and what is pending, over all rows. */
export interface PaymentSummary {
    collected: number;
    count: number;
    pending: number;
    pendingTenants: number;
}

@Injectable({
    providedIn: 'root'
})
export class PaymentService {
    private isScriptLoaded = false;

    constructor(
        private apiService: ApiService,
        private http: HttpClient,
        private tokenService: TokenService
    ) { }

    private loadRazorpayScript(): Promise<boolean> {
        return new Promise((resolve) => {
            if (this.isScriptLoaded && (window as any).Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement('script');
            // ngsw-bypass: the Angular service worker answered this request with its own "504 Gateway Timeout"
            // when its network fetch failed; bypassing it lets the browser load the script directly.
            script.src = 'https://checkout.razorpay.com/v1/checkout.js?ngsw-bypass=true';
            script.async = true;
            script.onload = () => {
                this.isScriptLoaded = true;
                resolve(true);
            };
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    }

    initiatePayment(ledgerId: string, amount: number): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                ledgerId: ledgerId,
                amount: amount,
                paymentMode: 'ONLINE' // Restored to ensure backend returns the Razorpay Key
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PAYMENT_INITIATE, payload);
    }

    verifyPayment(orderId: string, paymentId: string, signature: string): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                orderId: orderId,
                paymentId: paymentId,
                signature: signature
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PAYMENT_VERIFY, payload);
    }

    getAllPayments(page: number, size: number, search?: string, preference: PreferenceType = PreferenceType.YOURS): Observable<PaymentResponse> {
        const query = search?.trim();
        const requestObject: any = {
            page: page,
            size: size
        };

        // /payments/all ignores free text; /payments/search does a literal, case-insensitive match
        // on real TenantPaymentTxn fields (zestecore SafeSearch). Text search is on the tenant name.
        if (query) {
            requestObject.tenantName = query;
        }

        const payload = {
            requestObject,
            preference: preference
        };
        return this.apiService.doPost<PaymentResponse>(query ? APIPath.PAYMENT_SEARCH : APIPath.PAYMENT_GET_ALL, payload);
    }

    getPaymentSummary(): Observable<ApiResponse<PaymentSummary>> {
        return this.apiService.doPost<ApiResponse<PaymentSummary>>(APIPath.PAYMENT_SUMMARY,
            { requestObject: {}, preference: PreferenceType.YOURS });
    }

    /** /payments/search with field filters, e.g. {tenantId, ledgerId, status, purpose, type}. */
    searchPayments(filters: Record<string, string | number | boolean>, page: number, size: number,
        preference: PreferenceType = PreferenceType.YOURS): Observable<PaymentResponse> {
        const payload = {
            requestObject: { ...filters, page, size },
            preference: preference
        };
        return this.apiService.doPost<PaymentResponse>(APIPath.PAYMENT_SEARCH, payload);
    }

    /**
     * Receipt PDF for a confirmed payment (POST /payments/receipt {txnId}). The backend answers with
     * application/pdf bytes and a Content-Disposition filename, so this is a blob request.
     */
    downloadReceipt(txnId: string): Observable<HttpResponse<Blob>> {
        let headers = new HttpHeaders({ 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/pdf' });
        const token = this.tokenService.getAccessToken();
        if (token) {
            headers = headers.set('Authorization', `Bearer ${token}`);
        }
        return this.http.post(this.apiService.getBaseURL() + APIPath.PAYMENT_RECEIPT,
            JSON.stringify({ requestObject: { txnId } }),
            { headers, observe: 'response', responseType: 'blob' });
    }

    /** Downloads the receipt PDF and saves it with the backend's file name. */
    saveReceipt(txnId: string, fallbackName = 'receipt'): void {
        this.downloadReceipt(txnId).subscribe({
            next: (res) => {
                if (!res.body) {
                    this.apiService.openSnackBar('Receipt could not be downloaded.', 'ERROR');
                    return;
                }
                const cd = res.headers.get('Content-Disposition') || '';
                const match = /filename="?([^";]+)"?/i.exec(cd);
                const fileName = match ? match[1] : `${fallbackName.replace(/[\\/]/g, '-')}.pdf`;
                const url = window.URL.createObjectURL(res.body);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            },
            error: async (err) => {
                // Error bodies arrive as a Blob here; surface the backend message if there is one.
                let message = 'Receipt could not be downloaded.';
                try {
                    const text = err?.error instanceof Blob ? await err.error.text() : '';
                    const parsed = text ? JSON.parse(text) : null;
                    if (parsed?.message) message = parsed.message;
                } catch { /* keep the generic message */ }
                this.apiService.openSnackBar(message, 'ERROR');
            }
        });
    }

    /** Security deposit of a resident: {ledger, heldAmount, payments[]} (POST /deposits/get {tenantId}). */
    getDeposit(tenantId: string, silent = true): Observable<ApiResponse<any>> {
        // Silent by default: residents onboarded before deposits were tracked get "No deposit" (400).
        const payload = { requestObject: { tenantId } };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.DEPOSIT_GET, payload, silent);
    }

    getPaymentInquiry(id: string): Observable<SinglePaymentResponse> {
        const payload = {
            requestObject: {
                id: id
            }
        };
        return this.apiService.doPost<SinglePaymentResponse>(APIPath.PAYMENT_INQUIRY, payload);
    }

    /**
     * Body: {ledgerId, amount, paymentChannel: CASH|UPI|BANK_TRANSFER|QR, referenceNumber}. The
     * reference is required for every channel except CASH and must be unique per hostel.
     */
    recordOfflinePayment(ledgerId: string, amount: number, paymentChannel: string, referenceNumber?: string): Observable<ApiResponse<PaymentItem>> {
        const ref = referenceNumber?.trim();
        const payload = {
            requestObject: {
                ledgerId: ledgerId,
                amount: amount,
                paymentChannel: paymentChannel,
                ...(ref ? { referenceNumber: ref } : {})
            }
        };
        return this.apiService.doPost<ApiResponse<PaymentItem>>(APIPath.PAYMENT_OFFLINE, payload);
    }

    /**
     * POST /payments/refund {txnId, amount?, reason?}. Owner / finance only (BILLING:APPROVE).
     * Leave the amount out to refund everything not yet refunded; a refund above the refundable
     * amount is refused by the backend. Online payments are refunded through Razorpay.
     */
    refund(txnId: string, amount?: number | null, reason?: string | null): Observable<ApiResponse<PaymentItem>> {
        const trimmedReason = reason?.trim();
        const payload = {
            requestObject: {
                txnId,
                ...(amount != null && amount > 0 ? { amount } : {}),
                ...(trimmedReason ? { reason: trimmedReason } : {})
            }
        };
        return this.apiService.doPost<ApiResponse<PaymentItem>>(APIPath.PAYMENT_REFUND, payload);
    }

    getPaymentStatus(id: string): Observable<SinglePaymentResponse> {
        return this.getPaymentInquiry(id);
    }

    /** The late-fee rule in force for the caller's hostel (switched off when none was ever saved). */
    getLateFeeRule(): Observable<ApiResponse<LateFeeRule>> {
        return this.apiService.doPost<ApiResponse<LateFeeRule>>(APIPath.ZESTE_LATE_FEE_GET, { requestObject: {} });
    }

    saveLateFeeRule(rule: LateFeeRule): Observable<ApiResponse<LateFeeRule>> {
        return this.apiService.doPost<ApiResponse<LateFeeRule>>(APIPath.ZESTE_LATE_FEE_SAVE, { requestObject: rule });
    }

    verifyRazorpayKeys(keyId: string, keySecret: string): Observable<ApiResponse<any>> {
        const payload = {
            razorpayKeyId: keyId,
            razorpayKeySecret: keySecret
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.RAZORPAY_VERIFY, payload);
    }

    savePaymentGateway(gateway: string, keyId: string, keySecret: string): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                gateway: gateway,
                keyId: keyId,
                keySecret: keySecret
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PAYMENT_GATEWAY_CREATE, payload);
    }

    /** Silent by default: "Gateway config not found" (400) just means nothing is configured yet. */
    getPaymentGateway(gateway: string, silent = true): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                gateway: gateway
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PAYMENT_GATEWAY_GET, payload, silent);
    }

    /**
     * Body: {id, keyId?, keySecret?, active?, rotateWebhookSecret?}. Only send keyId / keySecret when
     * they changed: the backend never returns the secret, so there is nothing masked to send back.
     */
    updatePaymentGateway(id: string, changes: { keyId?: string; keySecret?: string; active?: boolean; rotateWebhookSecret?: boolean }): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                id: id,
                ...(changes.keyId ? { keyId: changes.keyId } : {}),
                ...(changes.keySecret ? { keySecret: changes.keySecret } : {}),
                ...(changes.active != null ? { active: changes.active } : {}),
                ...(changes.rotateWebhookSecret ? { rotateWebhookSecret: true } : {})
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PAYMENT_GATEWAY_UPDATE, payload);
    }


    /** Zeste's own Razorpay keys (plan fees). Platform admin only. The secret is never returned. */
    getPlatformGateway(): Observable<ApiResponse<any>> {
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PLATFORM_GATEWAY_GET, { requestObject: {} });
    }

    /** Leave keySecret out to keep the saved one. The backend rejects keys Razorpay does not accept. */
    savePlatformGateway(keyId: string, keySecret?: string, active?: boolean): Observable<ApiResponse<any>> {
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PLATFORM_GATEWAY_SAVE, {
            requestObject: { keyId, ...(keySecret ? { keySecret } : {}), ...(active != null ? { active } : {}) }
        });
    }

    async openRazorpayCheckout(orderData: any): Promise<any> {
        // Step 0: Ensure Script is Loaded
        const loaded = await this.loadRazorpayScript();
        if (!loaded) {
            throw new Error('SDK_LOAD_FAILED: Razorpay SDK could not be loaded. Please check your internet connection.');
        }

        // Defensive check: ensure a key exists before initializing Razorpay
        const rzpKey = orderData.razorpayKey || orderData.key || orderData.apiKey;

        if (!rzpKey) {
            console.error('Payment Error: No Razorpay Key found in initiation response.', orderData);
            throw new Error('CONFIG_ERROR: Authentication key (razorpayKey) is missing from the server response.');
        }

        return new Promise((resolve, reject) => {
            // The initiate response carries the exact paise amount of the order; fall back to rupees * 100.
            const amountInPaise = Number(orderData.amountPaise) || Math.round((Number(orderData.amount) || 0) * 100);

            const options = {
                key: rzpKey,
                amount: amountInPaise, // Razorpay takes amount in paise.
                currency: orderData.currency || "INR",
                name: "oneHostel",
                description: orderData.description || "Hostel Fee Payment",
                order_id: orderData.orderId,
                handler: (response: any) => {
                    // This is called when payment is successful
                    resolve({
                        ...response,
                        status: 'SUCCESS'
                    });
                },
                prefill: {
                    name: orderData.customerName || "",
                    email: orderData.customerEmail || "",
                    contact: orderData.customerContact || ""
                },
                notes: {
                    ledger_id: orderData.ledgerId || "",
                    tenant_id: orderData.tenantId || ""
                },
                theme: {
                    color: "#002B61" // Zeste Brand Color
                },
                modal: {
                    ondismiss: () => {
                        reject({ status: 'CANCELLED' });
                    },
                    backdropClose: false,
                    escape: false,
                    handleBack: true
                }
            };

            const rzp = new Razorpay(options);

            // Handle payment failure event
            rzp.on('payment.failed', (response: any) => {
                console.error('Razorpay Payment Failed:', response.error);
                reject({
                    status: 'FAILED',
                    error: response.error
                });
            });

            rzp.open();
        });
    }
}
