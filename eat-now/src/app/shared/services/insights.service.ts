import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';

export interface InsightsSummary {
  month: string;
  totalBeds: number;
  occupiedBeds: number;
  vacantBeds: number;
  maintenanceBeds?: number;
  occupancyPercent: number;
  rentBilled: number;
  rentCollected: number;
  collectionEfficiencyPercent: number;
  overdueTotal: number;
  overdueCount: number;
  topDefaulters: { tenantId: string; name: string | null; amount: number; monthsPending: number }[];
  upcomingMoveOuts: { tenantId: string; name: string; roomNumber: string | null; date: string }[];
  revenueByMonth: { month: string; amount: number }[];
  monthIncome: number;
  monthExpense: number;
}

@Injectable({ providedIn: 'root' })
export class InsightsService {
  constructor(private api: ApiService) {}

  summary(month?: string): Observable<ApiResponse<InsightsSummary>> {
    return this.api.doPost<ApiResponse<InsightsSummary>>(APIPath.ZESTE_INSIGHTS_SUMMARY, { requestObject: month ? { month } : {} });
  }
}
