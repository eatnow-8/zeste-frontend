import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

/** SCHEDULED: approved for a future date, bed held, moved on preferredDate. FAILED: that move could not be done. */
export type RoomChangeStatus = 'PENDING' | 'SCHEDULED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'FAILED';

/** A room a resident can move to (zestecore room-changes/my/options). rentDifference may be negative. */
export interface RoomOption {
  roomId: string;
  roomNumber: string;
  roomTypeName: string;
  floorName?: string | null;
  beds: number;
  vacant: number;
  monthlyRent: number;
  securityDeposit: number;
  rentDifference: number;
}

export interface RoomChange {
  id: string;
  tenantId: string;
  tenantName: string;
  fromRoomNumber: string;
  fromBedNumber?: string | null;
  fromRoomTypeName?: string | null;
  toRoomId: string;
  toRoomNumber: string;
  toRoomTypeName?: string | null;
  reason?: string | null;
  /** yyyy-MM-dd: the date the resident moves (required on new requests). */
  preferredDate?: string | null;
  status: RoomChangeStatus;
  oldRent: number;
  newRent: number;
  oldDeposit: number;
  newDeposit: number;
  toBedNumber?: string | null;
  /** Set when a future date is approved: the held bed and its bed_reservations id. */
  toBedId?: string | null;
  reservationId?: string | null;
  /** yyyy-MM-dd, set when approved. */
  rentEffectiveFrom?: string | null;
  decisionNote?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
  /** When the resident was actually moved. */
  movedAt?: string | null;
  createdAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class RoomChangeService {
  private readonly api = inject(ApiService);

  private post<T>(path: APIPath, requestObject: object): Observable<ApiResponse<T>> {
    return this.api.doPost<ApiResponse<T>>(path, { requestObject });
  }

  myOptions(): Observable<ApiResponse<RoomOption[]>> { return this.post(APIPath.ZESTE_ROOM_CHANGES_MY_OPTIONS, {}); }
  myRequest(toRoomId: string, reason: string | undefined, preferredDate: string): Observable<ApiResponse<RoomChange>> {
    return this.post(APIPath.ZESTE_ROOM_CHANGES_MY_REQUEST, { toRoomId, reason: reason || undefined, preferredDate });
  }
  myList(): Observable<ApiResponse<RoomChange[]>> { return this.post(APIPath.ZESTE_ROOM_CHANGES_MY_LIST, {}); }
  myCancel(id: string): Observable<ApiResponse<RoomChange>> { return this.post(APIPath.ZESTE_ROOM_CHANGES_MY_CANCEL, { id }); }

  list(status?: RoomChangeStatus | ''): Observable<ApiResponse<RoomChange[]>> {
    return this.post(APIPath.ZESTE_ROOM_CHANGES_LIST, { status: status || undefined });
  }
  approve(id: string, newRent?: number, note?: string): Observable<ApiResponse<RoomChange>> {
    return this.post(APIPath.ZESTE_ROOM_CHANGES_APPROVE, { id, newRent, note: note || undefined });
  }
  reject(id: string, note?: string): Observable<ApiResponse<RoomChange>> {
    return this.post(APIPath.ZESTE_ROOM_CHANGES_REJECT, { id, note: note || undefined });
  }
}
