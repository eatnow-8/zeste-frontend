import { Injectable } from '@angular/core';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { Observable, interval, of } from 'rxjs';
import { switchMap, takeWhile, first, timeout, catchError } from 'rxjs/operators';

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

    initiatePayment(ledgerId: string, amount: number): Observable<any> {
        const payload = {
            requestObject: {
                ledgerId: ledgerId,
                amount: amount,
                paymentMode: 'ONLINE' // Restored to ensure backend returns the Razorpay Key
            }
        };
        return this.apiService.doPost(APIPath.PAYMENT_INITIATE, payload);
    }

    getPaymentStatus(id: string, isOrderId: boolean = false): Observable<any> {
        if (isOrderId) {
            // If using orderId, call /payments/status (or similar as per backend)
            return this.apiService.doPost(APIPath.PAYMENT_STATUS, { orderId: id });
        }
        const payload = {
            requestObject: {
                id: id
            }
        };
        return this.apiService.doPost(APIPath.PAYMENT_INQUIRY, payload);
    }

    // Poll status every 2 seconds until it is SUCCESS or until timeout
    pollPaymentStatus(id: string, isOrderId: boolean = false, intervalSeconds: number = 2): Observable<any> {
        return interval(intervalSeconds * 1000).pipe(
            switchMap(() => this.getPaymentStatus(id, isOrderId)),
            takeWhile(response => {
                const currentStatus = response.status === 'SUCCESS' ? response.data?.status : response.status;
                return currentStatus !== 'SUCCESS';
            }, true),
            first(response => {
                const currentStatus = response.status === 'SUCCESS' ? response.data?.status : response.status;
                return currentStatus === 'SUCCESS';
            }, null),
            timeout(60000) // Timeout after 60 seconds
        );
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
            const options = {
                key: rzpKey,
                amount: orderData.amount * 100, // Razorpay takes amount in paise
                currency: "INR",
                name: "Zeste Hostel",
                description: "Hostel Fee Payment",
                order_id: orderData.orderId,
                handler: (response: any) => {
                    resolve(response);
                },
                prefill: {
                    name: "",
                    email: "",
                    contact: ""
                },
                theme: {
                    color: "#002B61" // Zeste Brand Color
                },
                modal: {
                    ondismiss: () => {
                        reject({ status: 'CANCELLED' });
                    }
                }
            };

            const rzp = new Razorpay(options);
            rzp.open();
        });
    }
}
