/** zestecore TenantFeeLedger.status. CARRY_FORWARD: balance moved into the next month's ledger. SETTLED: deposit closed at exit. */
export type LedgerStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'CARRY_FORWARD' | 'SETTLED';

/** Mirrors zestecore model TenantFeeLedger. */
export interface TenantFeeLedger {
    id: string;
    clientId: string;
    childClientId: string;
    tenantId: string;
    /** Not on the backend ledger; filled in on the client from the tenant list when available. */
    tenantName?: string;
    /** Not on the backend ledger; filled in on the client from the tenant list when available. */
    roomNumber?: string;
    /** totalAmount = this month's rent + oldDueAmount (balance carried forward from the previous month). */
    totalAmount: number;
    paidAmount: number;
    dueAmount: number;
    oldDueAmount?: number | null;
    /** Late fee charged so far. Already included in totalAmount and dueAmount, so rent = total - oldDue - lateFee. */
    lateFeeAmount?: number | null;
    /** Electricity / water charged so far. Already included in totalAmount and dueAmount, so rent = total - oldDue - lateFee - utility. */
    utilityAmount?: number | null;
    dueDate: string | Date;
    status: LedgerStatus;
    /** null / RENT = monthly rent ledger; DEPOSIT = security deposit. */
    /** UTIL_ELEC / UTIL_WATER / UTIL_BOTH = an electricity / water bill, a separate due from the rent. */
    ledgerType?: 'RENT' | 'DEPOSIT' | 'UTIL_ELEC' | 'UTIL_WATER' | 'UTIL_BOTH' | null;
    deductions?: { reason: string; amount: number }[] | null;
    settledAt?: string | null;
    settledBy?: string | null;
    settlementNote?: string | null;
    createdAt?: string;
    updatedAt?: string;
}

export function isDepositLedger(l: Pick<TenantFeeLedger, 'ledgerType'> | null | undefined): boolean {
    return l?.ledgerType === 'DEPOSIT';
}

export function isUtilityLedger(l: Pick<TenantFeeLedger, 'ledgerType'> | null | undefined): boolean {
    return !!l?.ledgerType && l.ledgerType.startsWith('UTIL_');
}

/** A ledger (rent or an electricity / water bill) that can still be paid (not a deposit, not carried forward / paid / settled). */
export function isPayableLedger(l: TenantFeeLedger | null | undefined): boolean {
    return !!l && !isDepositLedger(l)
        && (l.status === 'PENDING' || l.status === 'PARTIAL' || l.status === 'OVERDUE')
        && (Number(l.dueAmount) || 0) > 0;
}

/** A rent ledger that can still be paid: the same, but not an electricity / water bill. */
export function isPayableRentLedger(l: TenantFeeLedger | null | undefined): boolean {
    return isPayableLedger(l) && !isUtilityLedger(l);
}

export interface StatementEntry {
    date: string | Date;
    description: string;
    debit: number | null;
    credit: number | null;
    balance: number;
}

export interface LedgerResponse {
    success: boolean;
    message: string;
    data: TenantFeeLedger;
    status: number;
}

export interface LedgerListResponse {
    success: boolean;
    message: string;
    data: {
        records: TenantFeeLedger[];
        totalCount: number;
        page: number;
        size: number;
    };
    status: number;
}

export interface InitiatePaymentRequest {
    ledgerId: string;
    amount: number;
}

export interface PaymentInitiateResponse {
    status: string;
    message: string;
    data: {
        orderId: string;
        razorpayKey: string;
        amount: number;
        paymentTxnId?: string;
    };
}

export interface PaymentStatusResponse {
    status: 'INITIATED' | 'SUCCESS' | 'FAILED' | 'PENDING';
}

/** /payments/initiate response data. */
export interface PaymentOrder {
    orderId: string;
    razorpayKey: string;
    /** Rupees. */
    amount: number;
    /** Exact order amount in paise: use this for Razorpay Checkout. */
    amountPaise: number;
    currency: string;
    txnId: string;
}

/** /payments/verify response data. */
export interface PaymentVerifyResult {
    status: 'SUCCESS' | 'PENDING' | 'REFUNDED';
    txnId: string;
}
