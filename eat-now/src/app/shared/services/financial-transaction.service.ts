import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import {
    FinancialTransaction,
    FinancialTransactionListResponse,
    FinancialTransactionResponse,
    TransactionDashboardResponse,
    MonthlySummaryResponse,
    CategorySummaryResponse,
    TransactionSearchRequest,
    TransactionGetAllRequest,
    TransactionPreference,
    CategorySummaryRequest,
    MonthlySummaryRequest,
    TransactionType,
} from '../../features/finance/financial-transaction.model';

@Injectable({
    providedIn: 'root'
})
export class FinancialTransactionService {

    constructor(private apiService: ApiService) { }

    create(transaction: Partial<FinancialTransaction>): Observable<FinancialTransactionResponse> {
        const payload = { requestObject: transaction };
        return this.apiService.doPost<FinancialTransactionResponse>(APIPath.FINANCIAL_TX_CREATE, payload);
    }

    update(transaction: Partial<FinancialTransaction> & { id: string }): Observable<FinancialTransactionResponse> {
        const payload = { requestObject: transaction };
        return this.apiService.doPost<FinancialTransactionResponse>(APIPath.FINANCIAL_TX_UPDATE, payload);
    }

    // No delete: ledger entries are kept. A wrong one is reversed and marked CANCELLED by the server.
    cancel(id: string): Observable<FinancialTransactionResponse> {
        return this.apiService.doPost<FinancialTransactionResponse>(APIPath.FINANCIAL_TX_CANCEL, { requestObject: { id } });
    }

    getAll(
        page: number,
        size: number,
        preference: TransactionPreference = 'YOURS'
    ): Observable<FinancialTransactionListResponse> {
        // /all only reads page/size; text search goes through search() with field filters.
        const requestObject: TransactionGetAllRequest = { page, size };
        const payload = { requestObject, preference };
        return this.apiService.doPost<FinancialTransactionListResponse>(APIPath.FINANCIAL_TX_GET_ALL, payload);
    }

    search(request: TransactionSearchRequest, preference: TransactionPreference = 'YOURS'): Observable<FinancialTransactionListResponse> {
        const payload = { requestObject: request, preference };
        return this.apiService.doPost<FinancialTransactionListResponse>(APIPath.FINANCIAL_TX_SEARCH, payload);
    }

    searchExpenses(page: number, size: number, searchText?: string): Observable<FinancialTransactionListResponse> {
        const requestObject: TransactionSearchRequest = { transactionType: 'EXPENSE', page, size };
        if (searchText?.trim()) {
            // Literal match on the narration (the backend has no free-text search here).
            requestObject.narration = searchText.trim();
        }
        return this.search(requestObject);
    }

    searchByCategory(category: string, page: number, size: number): Observable<FinancialTransactionListResponse> {
        const requestObject: TransactionSearchRequest = { category: category as any, page, size };
        return this.search(requestObject);
    }

    searchByPartyType(partyType: string, page: number, size: number): Observable<FinancialTransactionListResponse> {
        const requestObject: TransactionSearchRequest = { partyType: partyType as any, page, size };
        return this.search(requestObject);
    }

    inquiry(id: string): Observable<FinancialTransactionResponse> {
        const payload = { requestObject: { id } };
        return this.apiService.doPost<FinancialTransactionResponse>(APIPath.FINANCIAL_TX_INQUIRY, payload);
    }

    getDashboard(): Observable<TransactionDashboardResponse> {
        return this.apiService.doPost<TransactionDashboardResponse>(APIPath.FINANCIAL_TX_DASHBOARD, {});
    }

    getMonthlySummary(year: number): Observable<MonthlySummaryResponse> {
        const payload: { requestObject: MonthlySummaryRequest } = { requestObject: { year } };
        return this.apiService.doPost<MonthlySummaryResponse>(APIPath.FINANCIAL_TX_MONTHLY_SUMMARY, payload);
    }

    getCategorySummary(type: TransactionType): Observable<CategorySummaryResponse> {
        const payload: { requestObject: CategorySummaryRequest } = { requestObject: { type } };
        return this.apiService.doPost<CategorySummaryResponse>(APIPath.FINANCIAL_TX_CATEGORY_SUMMARY, payload);
    }
}
