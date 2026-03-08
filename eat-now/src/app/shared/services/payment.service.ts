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

    constructor(private apiService: ApiService) { }

    initiatePayment(ledgerId: string, amount: number): Observable<any> {
        const payload = {
            requestObject: {
                ledgerId: ledgerId,
                amount: amount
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
        return new Promise((resolve, reject) => {
            const options = {
                key: orderData.razorpayKey,
                amount: orderData.amount * 100, // Razorpay takes amount in paise
                currency: "INR",
                name: "Zeste Hostel",
                description: "Hostel Fee Payment",
                order_id: orderData.orderId,
                handler: (response: any) => {
                    // response contains razorpay_payment_id, razorpay_order_id, razorpay_signature
                    resolve(response);
                },
                prefill: {
                    name: "", // Can be filled if we have user info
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
