import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type AllowedGender = 'MALE' | 'FEMALE' | 'ANY';

/** One room with its rule (RoomRuleServiceImpl.list). */
export interface RoomRuleRow {
  roomId: string;
  roomNumber: string;
  floorId?: string | null;
  floorName?: string | null;
  roomTypeName?: string | null;
  allowedGender: AllowedGender;
  roomTypeNote?: string | null;
}

export interface RoomRuleEntry {
  roomId: string;
  allowedGender: AllowedGender;
  roomTypeNote?: string | null;
}

@Injectable({ providedIn: 'root' })
export class RoomRuleService {
  private readonly api = inject(ApiService);

  list(): Observable<ApiResponse<RoomRuleRow[]>> {
    return this.api.doPost<ApiResponse<RoomRuleRow[]>>(APIPath.ZESTE_ROOM_RULES_LIST, { requestObject: {} });
  }

  save(rules: RoomRuleEntry[]): Observable<ApiResponse<number>> {
    return this.api.doPost<ApiResponse<number>>(APIPath.ZESTE_ROOM_RULES_SAVE, { requestObject: { rules } });
  }
}
