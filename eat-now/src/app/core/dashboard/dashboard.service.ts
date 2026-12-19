import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import {
  DashboardPeriod,
  DashboardSummary,
  RecentPayment,
  ExecutiveSummaryResponse,
  ExecutiveTransactionsResponse
} from './dashboard.model';

/**
 * Dashboard Service
 * Handles API integrations for admin dashboard summary and executive/CEO dashboard endpoints.
 */
@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  constructor(private apiService: ApiService, private preferenceService: PreferenceService) { }

  getSummary(period: DashboardPeriod = '6M'): Observable<ApiResponse<DashboardSummary>> {
    const payload = { requestObject: { period }, preference: this.preferenceService.getPreferenceValue() };
    return this.apiService.doPost<ApiResponse<DashboardSummary>>(APIPath.DASHBOARD_SUMMARY, payload);
  }

  getRecentPayments(limit: number = 10): Observable<ApiResponse<RecentPayment[]>> {
    const payload = { requestObject: { limit }, preference: this.preferenceService.getPreferenceValue() };
    return this.apiService.doPost<ApiResponse<RecentPayment[]>>(APIPath.DASHBOARD_RECENT_PAYMENTS, payload);
  }

  /**
   * CEO / Executive Summary API — POST /zestecore/dashboard/executive/summary
   * Everything (KPIs, revenue-by-branch, top-performing-hostels, revenue-vs-target, YTD-vs-target) in one call.
   */
  getExecutiveSummary(
    period: string = 'MONTH',
    branchId: string | null = null,
    limit: number = 5,
    year: number = new Date().getFullYear()
  ): Observable<ApiResponse<ExecutiveSummaryResponse>> {
    const payload = {
      requestObject: {
        period,
        branchId,
        limit,
        year
      }
    };
    return this.apiService.doPost<ApiResponse<ExecutiveSummaryResponse>>(APIPath.EXECUTIVE_DASHBOARD_SUMMARY, payload);
  }

  /**
   * CEO / Executive Transactions API — POST /zestecore/dashboard/executive/transactions
   */
  getExecutiveTransactions(
    period: string = 'MONTH',
    branchId: string | null = null,
    page: number = 0,
    size: number = 10
  ): Observable<ApiResponse<ExecutiveTransactionsResponse>> {
    const payload = {
      requestObject: {
        period,
        branchId,
        page,
        size
      }
    };
    return this.apiService.doPost<ApiResponse<ExecutiveTransactionsResponse>>(APIPath.EXECUTIVE_DASHBOARD_TRANSACTIONS, payload);
  }
}
