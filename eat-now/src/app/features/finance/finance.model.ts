import { ApiResponse, ApiPagingResponse } from '../../common-library/models/api-response.model';

export interface PaymentItem {
  id: string;
  amount: number;
  childClientId: string;
  clientId: string;
  createdAt: string | Date;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  initiatedBy: string;
  ledgerId: string;
  paymentChannel: string;
  paymentMode: string;
  referenceNumber: string;
  status: 'INITIATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  tenantId: string;
  tenantName: string | null;
  /** PAYMENT or REFUND. */
  type?: 'PAYMENT' | 'REFUND' | null;
  /** RENT or DEPOSIT. */
  purpose?: 'RENT' | 'DEPOSIT' | null;
  /** e.g. RCPT/2026-27/000045 (RFND/... for refunds); set once the payment is confirmed. */
  receiptNumber?: string | null;
  appliedLedgerId?: string | null;
  amountPaise?: number | null;
  refundedPaise?: number | null;
  failureReason?: string | null;
  settledAt?: string | null;
}

export type PaymentResponse = ApiResponse<ApiPagingResponse<PaymentItem>>;
export type SinglePaymentResponse = ApiResponse<PaymentItem>;
