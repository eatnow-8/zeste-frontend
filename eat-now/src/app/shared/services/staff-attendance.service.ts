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
  configured?: boolean;
}

export interface PayLine { name: string; type: 'EARNING' | 'DEDUCTION'; amount: number; prorate: boolean; }

export interface PayConfig { staffId: string; name: string; salary: number | null; configured: boolean; components: PayLine[]; }

export interface PaySlipLine { name: string; amount: number; payable: number; prorate?: boolean; }

/** One staff member's month: attendance counts, every day, each pay line and the net amount. */
export interface PayrollDetail {
  staffId: string; name: string; role?: string | null; month: string; daysInMonth: number;
  present: number; halfDays: number; absent: number; leave: number; unmarked: number;
  configured: boolean; share: number;
  earnings: PaySlipLine[]; deductions: PaySlipLine[];
  grossEarnings: number; totalDeductions: number; net: number | null;
  days: { date: string; status: StaffStatus | null }[];
}

@Injectable({ providedIn: 'root' })
export class StaffAttendanceService {
  private readonly api = inject(ApiService);

  sheet(date: string, search = ''): Observable<ApiResponse<StaffAttendanceRow[]>> {
    return this.api.doPost<ApiResponse<StaffAttendanceRow[]>>(APIPath.ZESTE_STAFF_ATTENDANCE_LIST, { requestObject: { date, search } });
  }

  save(marks: StaffMark[]): Observable<ApiResponse<number>> {
    return this.api.doPost<ApiResponse<number>>(APIPath.ZESTE_STAFF_ATTENDANCE_SAVE, { requestObject: { marks } });
  }

  payroll(month: string, search = ''): Observable<ApiResponse<PayrollRow[]>> {
    return this.api.doPost<ApiResponse<PayrollRow[]>>(APIPath.ZESTE_STAFF_ATTENDANCE_PAYROLL, { requestObject: { month, search } });
  }

  payrollDetail(staffId: string, month: string): Observable<ApiResponse<PayrollDetail>> {
    return this.api.doPost<ApiResponse<PayrollDetail>>(APIPath.ZESTE_STAFF_PAYROLL_DETAIL, { requestObject: { staffId, month } });
  }

  configGet(staffId: string): Observable<ApiResponse<PayConfig>> {
    return this.api.doPost<ApiResponse<PayConfig>>(APIPath.ZESTE_STAFF_PAYROLL_CONFIG_GET, { requestObject: { staffId } });
  }

  /** An empty list clears the structure: the staff salary is paid as one earning again. */
  configSave(staffId: string, components: PayLine[]): Observable<ApiResponse<number>> {
    return this.api.doPost<ApiResponse<number>>(APIPath.ZESTE_STAFF_PAYROLL_CONFIG_SAVE, { requestObject: { staffId, components } });
  }
}
