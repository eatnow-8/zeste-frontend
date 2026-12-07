import { PaymentItem } from '../finance.model';

/** Amount paid on a transaction, in paise (exact when the backend sends amountPaise). */
export function paidPaise(p: Pick<PaymentItem, 'amount' | 'amountPaise'>): number {
  return (p.amountPaise !== null && p.amountPaise !== undefined) ? Number(p.amountPaise) : Math.round((Number(p.amount) || 0) * 100);
}

/** Still refundable on a transaction, in paise: amount paid minus everything already refunded. */
export function refundablePaise(p: Pick<PaymentItem, 'amount' | 'amountPaise' | 'refundedPaise'>): number {
  return Math.max(0, paidPaise(p) - (Number(p.refundedPaise) || 0));
}

/** Rupees already refunded on a transaction. */
export function refundedRupees(p: Pick<PaymentItem, 'refundedPaise'>): number {
  return (Number(p.refundedPaise) || 0) / 100;
}

/**
 * A refund can be raised on a confirmed (SUCCESS) payment - online or offline - that is a payment
 * (not itself a refund) and still has something left to refund.
 */
export function canRefundPayment(p: PaymentItem): boolean {
  if (p.status !== 'SUCCESS') return false;
  if (p.type && p.type !== 'PAYMENT') return false;
  return refundablePaise(p) > 0;
}

/** Receipts (or refund notes) only exist once the payment is confirmed. */
export function canDownloadReceipt(p: PaymentItem): boolean {
  return p.status === 'SUCCESS' || p.status === 'REFUNDED' || !!p.receiptNumber;
}
