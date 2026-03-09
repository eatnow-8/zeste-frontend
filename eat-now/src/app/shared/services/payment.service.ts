import { Injectable } from '@angular/core';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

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

    getPaymentStatus(id: string): Observable<any> {
        const payload = {
            requestObject: {
                id: id
            }
        };
        return this.apiService.doPost(APIPath.PAYMENT_INQUIRY, payload);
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
                amount: orderData.amount * 100, // Razorpay takes amount in paise. Ensure this matches what was sent to backend.
                currency: orderData.currency || "INR",
                name: "Zeste",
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
                    backdropClose: false, // Prevents closing by clicking outside
                    escape: false,         // Prevents closing with Esc key
                    handleBack: true       // Better handling on mobile
                }
            };

            const rzp = new Razorpay(options);
            rzp.open();
        });
    }
}
