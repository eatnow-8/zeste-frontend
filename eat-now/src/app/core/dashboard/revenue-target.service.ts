import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { RevenueTarget, RevenueTargetListResponse, RevenueTargetSetRequest } from './revenue-target.models';

/** Monthly revenue targets (zestecore /dashboard/targets/*). Months are yyyy-MM. */
@Injectable({ providedIn: 'root' })
export class RevenueTargetService {
  constructor(private apiService: ApiService) { }

  /** POST /dashboard/targets/list {fromMonth, toMonth}. Silent by default: the card just stays empty. */
  list(fromMonth: string, toMonth: string, silent = true): Observable<ApiResponse<RevenueTargetListResponse>> {
    return this.apiService.doPost<ApiResponse<RevenueTargetListResponse>>(
      APIPath.DASHBOARD_TARGETS_LIST, { requestObject: { fromMonth, toMonth } }, silent);
  }

  /** POST /dashboard/targets/set {month, targetAmount, currency}. Setting a month again replaces its target. */
  set(request: RevenueTargetSetRequest): Observable<ApiResponse<RevenueTarget>> {
    const requestObject: RevenueTargetSetRequest = {
      month: request.month,
      targetAmount: request.targetAmount,
      currency: request.currency || 'INR'
    };
    return this.apiService.doPost<ApiResponse<RevenueTarget>>(APIPath.DASHBOARD_TARGETS_SET, { requestObject });
  }
}
