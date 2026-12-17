import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';

/** zestecore /stays/checkout/settlement: read-only breakdown, nothing is posted. */
export interface CheckoutSettlement {
  checkOutDate: string;
  unpaidDues: number;
  daysStayed: number;
  daysInMonth: number;
  proratedRent: number;
  noticeShortfallDays: number;
  noticeShortfallCharge: number;
  lockInBreached: boolean;
  lockInPenalty: number;
  totalCharges: number;
  depositHeld: number;
  /** Deposit left after the charges: refund to the resident. */
  refundAmount: number;
  /** Charges beyond the deposit: the resident still owes this. */
  amountDue: number;
}

export interface RentRevision {
  effectiveFrom: string;
  rentAmount: number;
  reason?: string;
  revisedBy?: string;
  revisedAt?: string;
}

export interface RentRevisionInfo {
  tenantId: string;
  currentRent: number;
  revisions: RentRevision[];
}

@Injectable({ providedIn: 'root' })
export class SettlementService {
  constructor(private api: ApiService) { }

  preview(tenantId: string, checkOutDate?: string): Observable<ApiResponse<CheckoutSettlement>> {
    return this.api.doPost<ApiResponse<CheckoutSettlement>>(
      APIPath.ZESTE_CHECKOUT_SETTLEMENT, { requestObject: { tenantId, ...(checkOutDate ? { checkOutDate } : {}) } });
  }

  listRentRevisions(tenantId: string): Observable<ApiResponse<RentRevisionInfo>> {
    return this.api.doPost<ApiResponse<RentRevisionInfo>>(APIPath.ZESTE_RENT_REVISION_LIST, { requestObject: { tenantId } });
  }

  saveRentRevision(body: { tenantId: string; effectiveFrom: string; rentAmount: number; reason?: string }): Observable<ApiResponse<RentRevisionInfo>> {
    return this.api.doPost<ApiResponse<RentRevisionInfo>>(APIPath.ZESTE_RENT_REVISION_SAVE, { requestObject: body });
  }
}
