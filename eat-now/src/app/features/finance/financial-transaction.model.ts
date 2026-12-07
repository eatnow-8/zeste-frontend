import { ApiResponse, ApiPagingResponse } from '../../common-library/models/api-response.model';

// Mirrors zestecore ZesteEnums.FinancialTransactionType
export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

// Mirrors zestecore ZesteEnums.PartyType
export type PartyType = 'TENANT' | 'STAFF' | 'VENDOR' | 'HOSTEL' | 'BANK' | 'OTHER';

// Mirrors zestecore ZesteEnums.FinancialCategory
export type TransactionCategory =
    // income
    | 'RENT_COLLECTION'
    | 'SECURITY_DEPOSIT'
    | 'PENALTY'
    | 'REFUND_REVERSAL'
    | 'OTHER_INCOME'
    // expense
    | 'INVENTORY_PURCHASE'
    | 'SALARY_PAYMENT'
    | 'ELECTRICITY_BILL'
    | 'WATER_BILL'
    | 'INTERNET_BILL'
    | 'MAINTENANCE_EXPENSE'
    | 'REFUND'
    | 'PETTY_CASH'
    | 'OTHER_EXPENSE';

// Mirrors zestecore ZesteEnums.FinancialReferenceType
export type FinancialReferenceType =
    | 'TENANT_PAYMENT'
    | 'INVENTORY_BATCH'
    | 'PURCHASE_ORDER'
    | 'SALARY_PAYMENT'
    | 'SECURITY_DEPOSIT'
    | 'REFUND'
    | 'MANUAL_ENTRY';

// Backend stores paymentMode as a free string; these are the values offered in the UI.
export type PaymentMethodType =
    | 'CASH'
    | 'BANK_TRANSFER'
    | 'CHEQUE'
    | 'UPI'
    | 'CREDIT_CARD'
    | 'DEBIT_CARD'
    | 'ONLINE';

/**
 * Mirrors zestecore model FinancialTransaction. The backend mapper is strict (unknown fields are
 * rejected with 400), so only send these fields.
 */
export interface FinancialTransaction {
    id: string;
    clientId?: string;
    childClientId?: string;
    transactionNumber?: string;
    transactionType: TransactionType;
    category: TransactionCategory;
    customCategory?: string;
    amount: number;
    partyType?: PartyType;
    partyId?: string;
    partyName?: string;
    referenceType?: FinancialReferenceType;
    referenceId?: string;
    narration?: string;
    paymentMode?: string;
    financialAccount?: string;
    status?: string;
    transactionDate?: string;
    createdAt?: string;
    updatedAt?: string;
}

/**
 * /financial-transactions/search: every key other than page/size is a literal, case-insensitive
 * field match (zestecore SafeSearch), AND-ed together. Only real model fields make sense here.
 */
export interface TransactionSearchRequest {
    transactionType?: TransactionType;
    category?: TransactionCategory;
    partyType?: PartyType;
    partyId?: string;
    narration?: string;
    partyName?: string;
    page: number;
    size: number;
}

export interface TransactionGetAllRequest {
    page: number;
    size: number;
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
