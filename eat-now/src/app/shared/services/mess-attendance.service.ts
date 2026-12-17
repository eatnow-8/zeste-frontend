import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type Meal = 'BREAKFAST' | 'LUNCH' | 'DINNER';
export type MessStatus = 'ATE' | 'SKIPPED' | 'OPTED_OUT';

export interface MessRow {
  tenantId: string;
  name: string;
  roomNumber?: string | null;
  status: MessStatus | null;
  /** The resident's status for each meal of the day. */
  meals?: Partial<Record<Meal, MessStatus>>;
}

export interface MessSheet {
  rows: MessRow[];
  counts: Record<string, number>;
  optOutsByMeal?: Record<string, number>;
}

/** One meal in the resident's next 7 days. */
export interface MyMeal { date: string; meal: Meal; status: MessStatus | null; }

export interface MessMark { tenantId: string; status: MessStatus; }

@Injectable({ providedIn: 'root' })
export class MessAttendanceService {
  private readonly api = inject(ApiService);

  sheet(date: string, meal: Meal): Observable<ApiResponse<MessSheet>> {
    return this.api.doPost<ApiResponse<MessSheet>>(APIPath.ZESTE_MESS_ATTENDANCE_LIST, { requestObject: { date, meal } });
  }

  myList(): Observable<ApiResponse<MyMeal[]>> {
    return this.api.doPost<ApiResponse<MyMeal[]>>(APIPath.ZESTE_MESS_ATTENDANCE_MY_LIST, { requestObject: {} });
  }

  mySave(date: string, meal: Meal, optOut: boolean): Observable<ApiResponse<boolean>> {
    return this.api.doPost<ApiResponse<boolean>>(APIPath.ZESTE_MESS_ATTENDANCE_MY_SAVE, { requestObject: { date, meal, optOut } });
  }

  save(date: string, meal: Meal, marks: MessMark[]): Observable<ApiResponse<number>> {
    return this.api.doPost<ApiResponse<number>>(APIPath.ZESTE_MESS_ATTENDANCE_SAVE, { requestObject: { date, meal, marks } });
  }
}
