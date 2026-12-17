import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type UtilityType = 'ELECTRICITY' | 'WATER';

/** One room on the meter sheet (zestecore UtilityBillingServiceImpl.sheet). */
export interface MeterRow {
  roomId: string;
  roomNumber: string;
  floorName?: string | null;
  residents: number;
  saved: boolean;
  previousReading: number | null;
  currentReading: number | null;
  ratePerUnit: number | null;
  unitsUsed: number | null;
  amount: number | null;
  /** Residents with no bill for the month yet, so not charged. */
  skipped: number;
}

export interface MeterEntry {
  roomId: string;
  previousReading?: number | null;
  currentReading: number;
  ratePerUnit: number;
}

@Injectable({ providedIn: 'root' })
export class UtilityService {
  private readonly api = inject(ApiService);

  sheet(month: string, type: UtilityType): Observable<ApiResponse<MeterRow[]>> {
    return this.api.doPost<ApiResponse<MeterRow[]>>(APIPath.ZESTE_UTILITIES_LIST, { requestObject: { month, type } });
  }

  save(month: string, type: UtilityType, entries: MeterEntry[]): Observable<ApiResponse<{ roomNumber: string; skipped: number }[]>> {
    return this.api.doPost<ApiResponse<{ roomNumber: string; skipped: number }[]>>(
      APIPath.ZESTE_UTILITIES_SAVE, { requestObject: { month, type, entries } });
  }
}
