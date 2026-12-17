import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type StaffStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE';

/** One staff member on the day's sheet (zestecore StaffAttendanceServiceImpl.sheet). */
export interface StaffAttendanceRow {
  staffId: string;
  name: string;
  role?: string | null;
  status: StaffStatus | null;
}

export interface StaffMark { staffId: string; date: string; status: StaffStatus; }

export interface PayrollRow {
  staffId: string;
  name: string;
  role?: string | null;
  present: number;
  halfDays: number;
  absent: number;
  leave: number;
  daysInMonth: number;
  salary: number | null;
  payable: number | null;
}

@Injectable({ providedIn: 'root' })
export class StaffAttendanceService {
  private readonly api = inject(ApiService);

  sheet(date: string): Observable<ApiResponse<StaffAttendanceRow[]>> {
    return this.api.doPost<ApiResponse<StaffAttendanceRow[]>>(APIPath.ZESTE_STAFF_ATTENDANCE_LIST, { requestObject: { date } });
  }

  save(marks: StaffMark[]): Observable<ApiResponse<number>> {
    return this.api.doPost<ApiResponse<number>>(APIPath.ZESTE_STAFF_ATTENDANCE_SAVE, { requestObject: { marks } });
  }

  payroll(month: string): Observable<ApiResponse<PayrollRow[]>> {
    return this.api.doPost<ApiResponse<PayrollRow[]>>(APIPath.ZESTE_STAFF_ATTENDANCE_PAYROLL, { requestObject: { month } });
  }
}
