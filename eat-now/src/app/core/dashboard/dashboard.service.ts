import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { PlatformData } from './platform-view';
import { HostelRef } from '../../features/finance/services/subscription.models';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import {
  DashboardPeriod,
  DashboardSummary,
  RecentPayment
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

  /** Every hostel and branch, for the platform admin's counts. Null if the call fails. */
  getHostels(): Observable<PlatformData['hostels']> {
    return this.apiService.doPost<ApiResponse<HostelRef[] | { records?: HostelRef[]; totalCount?: number }>>(APIPath.CLIENT_ONBOARDING_GET_ALL, { requestObject: { page: 0, size: 500 } }, true).pipe(
      map(res => {
        if (!res?.success || !res.data) return null;
        const paged = Array.isArray(res.data) ? { records: res.data, totalCount: res.data.length } : res.data;
        const records = paged.records || [];
        return { total: paged.totalCount ?? records.length, records };
      })
    );
  }
}
