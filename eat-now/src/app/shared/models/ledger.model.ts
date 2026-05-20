export interface TenantFeeLedger {
    id: string;
    clientId: string;
    childClientId: string;
    tenantId: string;
    tenantName?: string;
    roomNumber?: string;
    joinedAt?: string;
    securityDeposit?: number;
    totalAmount: number;
    paidAmount: number;
    dueAmount: number;
    oldDueAmount?: number | null;
    dueDate: string | Date;
    status: 'PENDING' | 'PARTIAL' | 'SUCCESS' | 'OVERDUE';
    createdAt?: string;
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
