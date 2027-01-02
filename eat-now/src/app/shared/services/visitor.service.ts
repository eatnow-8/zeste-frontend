import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type VisitorStatus = 'IN' | 'OUT' | 'EXPECTED' | 'CANCELLED';

/** Same rule as zestecore: a 10 digit mobile number, optionally with +91. */
export const VISITOR_PHONE = /^(\+91[ -]?)?[6-9]\d{9}$/;
export const VISITOR_STATUS_LABEL: Record<VisitorStatus, string> = { IN: 'Inside', EXPECTED: 'Expected', CANCELLED: 'Cancelled', OUT: 'Left' };

/** A gate entry (zestecore VisitorLogServiceImpl). Times are local "yyyy-MM-ddTHH:mm". */
export interface Visitor {
  id?: string;
  visitorName: string;
  phone?: string | null;
  purpose?: string | null;
  tenantId?: string | null;
  tenantName?: string | null;
  roomNumber?: string | null;
  bedNumber?: number | null;
  inTime?: string | null;
  outTime?: string | null;
  status?: VisitorStatus;
  idNote?: string | null;
  /** Printed on the pass as a QR code; the gate finds the visit by it. */
  passCode?: string | null;
  hostelName?: string | null;
  hostelCity?: string | null;
  /** Staff: save as an expected visit with a pass instead of logging the guest as already in. */
  expected?: boolean;
}

@Injectable({ providedIn: 'root' })
export class VisitorService {
  private readonly api = inject(ApiService);

  list(status?: VisitorStatus | '', date?: string): Observable<ApiResponse<Visitor[]>> {
    return this.api.doPost<ApiResponse<Visitor[]>>(APIPath.ZESTE_VISITORS_LIST,
      { requestObject: { status: status || undefined, date: date || undefined } });
  }

  /** Resident: own pre-approved/past guests. */
  myList(): Observable<ApiResponse<Visitor[]>> {
    return this.api.doPost<ApiResponse<Visitor[]>>(APIPath.ZESTE_VISITORS_MY_LIST, { requestObject: {} });
  }

  /** Resident: pre-approve a guest (inTime = expected time) or cancel one ({id, status: 'CANCELLED'}). */
  mySave(visitor: Partial<Visitor>): Observable<ApiResponse<Visitor>> {
    return this.api.doPost<ApiResponse<Visitor>>(APIPath.ZESTE_VISITORS_MY_SAVE, { requestObject: visitor });
  }

  /** Gate: the visit a pass code belongs to (any status). */
  pass(passCode: string): Observable<ApiResponse<Visitor>> {
    return this.api.doPost<ApiResponse<Visitor>>(APIPath.ZESTE_VISITORS_PASS, { requestObject: { passCode } });
  }

  save(visitor: Visitor): Observable<ApiResponse<Visitor>> {
    return this.api.doPost<ApiResponse<Visitor>>(APIPath.ZESTE_VISITORS_SAVE, { requestObject: visitor });
  }
}
