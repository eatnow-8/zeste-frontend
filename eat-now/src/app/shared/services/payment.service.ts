import { Injectable } from '@angular/core';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceType } from '../../common-library/services/preference.service';
import { APIPath } from '../../common-library/api-enum';
import { Observable } from 'rxjs';
import { PaymentItem, PaymentResponse, SinglePaymentResponse } from '../../features/finance/finance.model';
import { ApiResponse } from '../../common-library/models/api-response.model';

declare var Razorpay: any;

@Injectable({
    providedIn: 'root'
})
export class PaymentService {
    private isScriptLoaded = false;

    constructor(private apiService: ApiService) { }

    private loadRazorpayScript(): Promise<boolean> {
        return new Promise((resolve) => {
            if (this.isScriptLoaded && (window as any).Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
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

        if (query) {
            requestObject.searchText = query;
        }

        const payload = {
            requestObject,
            preference: preference
        };
        return this.apiService.doPost<PaymentResponse>(APIPath.PAYMENT_GET_ALL, payload);
    }

    getPaymentInquiry(id: string): Observable<SinglePaymentResponse> {
        const payload = {
            requestObject: {
                id: id
            }
        };
        return this.apiService.doPost<SinglePaymentResponse>(APIPath.PAYMENT_INQUIRY, payload);
    }

    recordOfflinePayment(ledgerId: string, amount: number, paymentChannel: string, referenceNumber: string): Observable<ApiResponse<PaymentItem>> {
        const payload = {
            requestObject: {
                ledgerId: ledgerId,
                amount: amount,
                paymentChannel: paymentChannel,
                referenceNumber: referenceNumber
            }
        };
        return this.apiService.doPost<ApiResponse<PaymentItem>>(APIPath.PAYMENT_OFFLINE, payload);
    }

    getPaymentStatus(id: string): Observable<SinglePaymentResponse> {
        return this.getPaymentInquiry(id);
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

    getPaymentGateway(gateway: string): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                gateway: gateway
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PAYMENT_GATEWAY_GET, payload);
    }

    updatePaymentGateway(id: string, keyId: string, keySecret: string, active: boolean): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                id: id,
                keyId: keyId,
                keySecret: keySecret,
                active: active
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.PAYMENT_GATEWAY_UPDATE, payload);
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
            const numAmount = Number(orderData.amount) || 0;
            const amountInPaise = numAmount > 100000 ? numAmount : numAmount * 100;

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
