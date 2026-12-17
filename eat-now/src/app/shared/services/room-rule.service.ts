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
  /** null = no rule saved for this room yet. */
  allowedGender: AllowedGender | null;
  roomTypeNote?: string | null;
  /** Residents living in the room, and how many of them the rule does not allow. */
  occupants?: number;
  conflicts?: number;
}

export interface RoomRuleEntry {
  roomId: string;
  allowedGender: AllowedGender;
  roomTypeNote?: string | null;
}

/** conflicts = residents already in a room that the new rule is not meant for (they are not moved). */
export interface RoomRuleSaved { saved: number; conflicts: number; }

@Injectable({ providedIn: 'root' })
export class RoomRuleService {
  private readonly api = inject(ApiService);

  list(): Observable<ApiResponse<RoomRuleRow[]>> {
    return this.api.doPost<ApiResponse<RoomRuleRow[]>>(APIPath.ZESTE_ROOM_RULES_LIST, { requestObject: {} });
  }

  save(rules: RoomRuleEntry[]): Observable<ApiResponse<RoomRuleSaved>> {
    return this.api.doPost<ApiResponse<RoomRuleSaved>>(APIPath.ZESTE_ROOM_RULES_SAVE, { requestObject: { rules } });
  }

  /** One choice for many rooms. A blank note keeps each room's own note unless applyNote is set. */
  saveMany(roomIds: string[], allowedGender: AllowedGender, roomTypeNote: string, applyNote: boolean): Observable<ApiResponse<RoomRuleSaved>> {
    return this.api.doPost<ApiResponse<RoomRuleSaved>>(APIPath.ZESTE_ROOM_RULES_SAVE, { requestObject: { roomIds, allowedGender, roomTypeNote, applyNote } });
  }
}
