import { ApiResponse, ApiPagingResponse } from '../../common-library/models/api-response.model';

export type TransactionType = 'INCOME' | 'EXPENSE';

export type PartyType = 'VENDOR' | 'TENANT' | 'STAFF' | 'OTHER';

export type TransactionCategory =
    | 'INVENTORY_PURCHASE'
    | 'SALARY_PAYMENT'
    | 'RENT_COLLECTION'
    | 'UTILITY_BILL'
    | 'MAINTENANCE'
    | 'SUPPLIES'
    | 'TRANSPORT'
    | 'MARKETING'
    | 'INSURANCE'
    | 'TAXES'
    | 'OTHER_EXPENSE'
    | 'OTHER_INCOME';

export type PaymentMethodType =
    | 'CASH'
    | 'BANK_TRANSFER'
    | 'CHEQUE'
    | 'UPI'
    | 'CREDIT_CARD'
    | 'DEBIT_CARD'
    | 'ONLINE';

export interface FinancialTransaction {
    id: string;
    transactionType: TransactionType;
    category: TransactionCategory;
    partyType?: PartyType;
    partyId?: string;
    partyName?: string;
    title: string;
    description?: string;
    amount: number;
    date: string;
    paymentMethod: PaymentMethodType;
    referenceNumber?: string;
    notes?: string;
    attachmentUrl?: string;
    attachmentName?: string;
    clientId?: string;
    childClientId?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface TransactionSearchRequest {
    transactionType?: TransactionType;
    category?: TransactionCategory;
    partyType?: PartyType;
    partyId?: string;
    searchText?: string;
    fromDate?: string;
    toDate?: string;
    page: number;
    size: number;
}

export interface TransactionGetAllRequest {
    page: number;
    size: number;
    searchText?: string;
}

export interface TransactionDashboard {
    totalIncome: number;
    totalExpense: number;
    netProfit: number;
    totalTransactions: number;
}

export interface MonthlySummary {
    month: number;
    income: number;
    expense: number;
    profit: number;
}

export interface CategorySummary {
    category: TransactionCategory;
    amount: number;
}

export interface CategorySummaryRequest {
    type: TransactionType;
}

export interface MonthlySummaryRequest {
    year: number;
}

// Response types
export type FinancialTransactionListResponse = ApiResponse<ApiPagingResponse<FinancialTransaction>>;
export type FinancialTransactionResponse = ApiResponse<FinancialTransaction>;
export type TransactionDashboardResponse = ApiResponse<TransactionDashboard>;
export type MonthlySummaryResponse = ApiResponse<MonthlySummary[]>;
export type CategorySummaryResponse = ApiResponse<CategorySummary[]>;

// Preference type (mirrors existing pattern)
export type TransactionPreference = 'YOURS' | 'ALL';
