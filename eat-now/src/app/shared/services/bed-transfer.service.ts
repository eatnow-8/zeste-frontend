import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { Paged } from './stay.models';

export interface BedTransferRequest {
  tenantId: string;
  toBedId: string;
  transferDate?: string;
  reason?: string;
  newRent?: number;
}

export interface BedTransferRecord {
  id: string;
  tenantId: string;
  tenantName?: string;
  fromRoomNumber?: string;
  fromBedNumber: number;
  toRoomNumber?: string;
  toBedNumber: number;
  transferDate: string;
  reason?: string;
  oldRent?: number;
  newRent?: number;
  transferredBy?: string;
}

/** Bed / room transfer (zestecore /stays/transfer and /stays/transfer/list). */
@Injectable({ providedIn: 'root' })
export class BedTransferService {
  constructor(private api: ApiService) { }

  transfer(body: BedTransferRequest): Observable<ApiResponse<{ tenantId: string }>> {
    return this.api.doPost<ApiResponse<{ tenantId: string }>>(APIPath.ZESTE_STAYS_TRANSFER, { requestObject: body });
  }

  history(tenantId?: string, page = 0, size = 50, preference?: string): Observable<ApiResponse<Paged<BedTransferRecord>>> {
    return this.api.doPost<ApiResponse<Paged<BedTransferRecord>>>(
      APIPath.ZESTE_STAYS_TRANSFER_LIST,
      { requestObject: { page, size, ...(tenantId ? { tenantId } : {}) }, ...(preference ? { preference } : {}) }, true);
  }
}
