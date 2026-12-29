import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import {
  BedReservation, BedStay, CheckoutPlanResult, GuestBill, GuestCheckInRequest, CheckoutRow, Paged, ReservationCloseOutcome, ReserveBedRequest
} from './stay.models';

/** Check-in / check-out and bed reservations (zestecore /stays/* and /reservations/*). */
@Injectable({ providedIn: 'root' })
export class StayService {
  constructor(private api: ApiService) { }

  /** Resident: own record (tenantId ignored by the server). Staff: pass the resident's id. */
  requestCheckout(body: { tenantId?: string; expectedCheckOutDate: string; reason?: string }): Observable<ApiResponse<CheckoutPlanResult & GuestBill>> {
    return this.api.doPost<ApiResponse<CheckoutPlanResult & GuestBill>>(APIPath.STAY_CHECKOUT_REQUEST, { requestObject: body });
  }

  cancelCheckout(tenantId?: string): Observable<ApiResponse<{ tenantId: string }>> {
    return this.api.doPost<ApiResponse<{ tenantId: string }>>(APIPath.STAY_CHECKOUT_CANCEL, { requestObject: { tenantId } });
  }

  /** Staff: actual check-out. Deactivates the resident and frees the bed. */
  completeCheckout(body: { tenantId: string; checkOutDate: string; reason?: string; noticeServed?: boolean; notes?: string }): Observable<ApiResponse<GuestBill>> {
    return this.api.doPost<ApiResponse<GuestBill>>(APIPath.STAY_CHECKOUT_COMPLETE, { requestObject: body });
  }

  listCheckouts(page = 0, size = 100, preference?: string): Observable<ApiResponse<Paged<CheckoutRow>>> {
    return this.api.doPost<ApiResponse<Paged<CheckoutRow>>>(
      APIPath.STAY_CHECKOUT_LIST, { requestObject: { page, size }, ...(preference ? { preference } : {}) }, true);
  }

  markCheckin(tenantId: string, checkInDate: string): Observable<ApiResponse<{ tenantId: string }>> {
    return this.api.doPost<ApiResponse<{ tenantId: string }>>(APIPath.STAY_CHECKIN_MARK, { requestObject: { tenantId, checkInDate } });
  }

  beds(preference?: string): Observable<ApiResponse<BedStay[]>> {
    return this.api.doPost<ApiResponse<BedStay[]>>(APIPath.STAY_BEDS, { requestObject: {}, ...(preference ? { preference } : {}) }, true);
  }

  reserve(body: ReserveBedRequest): Observable<ApiResponse<BedReservation>> {
    return this.api.doPost<ApiResponse<BedReservation>>(APIPath.RESERVATION_CREATE, { requestObject: body });
  }

  guestCheckIn(body: GuestCheckInRequest): Observable<ApiResponse<GuestBill>> {
    return this.api.doPost<ApiResponse<GuestBill>>(APIPath.STAY_GUEST_CHECKIN, { requestObject: body });
  }

  /** Gives a waiting booking its bed, or moves a booking to another bed. */
  assignBed(id: string, bedId: string): Observable<ApiResponse<BedReservation>> {
    return this.api.doPost<ApiResponse<BedReservation>>(APIPath.RESERVATION_ASSIGN, { requestObject: { id, bedId } });
  }

  listReservations(status?: string, page = 0, size = 100, preference?: string): Observable<ApiResponse<Paged<BedReservation>>> {
    return this.api.doPost<ApiResponse<Paged<BedReservation>>>(
      APIPath.RESERVATION_LIST, { requestObject: { page, size, ...(status ? { status } : {}) }, ...(preference ? { preference } : {}) }, true);
  }

  closeReservation(id: string, outcome: ReservationCloseOutcome, notes?: string): Observable<ApiResponse<BedReservation>> {
    return this.api.doPost<ApiResponse<BedReservation>>(APIPath.RESERVATION_CLOSE, { requestObject: { id, outcome, ...(notes ? { notes } : {}) } });
  }
}
