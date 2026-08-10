import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { DashboardPeriod, DashboardSummary, RecentPayment } from './dashboard.model';

/**
 * Dashboard Service
 * Handles API integrations for the home dashboard summary and recent payments widgets.
 */
@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  constructor(private apiService: ApiService) { }

  getSummary(period: DashboardPeriod = '6M'): Observable<ApiResponse<DashboardSummary>> {
    const payload = { requestObject: { period } };
    return this.apiService.doPost<ApiResponse<DashboardSummary>>(APIPath.DASHBOARD_SUMMARY, payload);
  }

  getRecentPayments(limit: number = 10): Observable<ApiResponse<RecentPayment[]>> {
    const payload = { requestObject: { limit } };
    return this.apiService.doPost<ApiResponse<RecentPayment[]>>(APIPath.DASHBOARD_RECENT_PAYMENTS, payload);
  }
}
