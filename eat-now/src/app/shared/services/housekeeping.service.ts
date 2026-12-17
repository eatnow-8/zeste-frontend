import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type TaskType = 'CLEANING' | 'MAINTENANCE' | 'INSPECTION';
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

/** zestecore HousekeepingTask. A damage charge is only recorded, not billed. */
export interface HousekeepingTask {
  id?: string;
  title: string;
  type: TaskType;
  roomId?: string | null;
  roomLabel?: string | null;
  assignedTo?: string | null;
  status: TaskStatus;
  dueDate?: string | null;
  notes?: string | null;
  damageCharge?: number | null;
  tenantId?: string | null;
  tenantName?: string | null;
}

@Injectable({ providedIn: 'root' })
export class HousekeepingService {
  private readonly api = inject(ApiService);

  list(filter: { status?: TaskStatus | ''; type?: TaskType | '' }): Observable<ApiResponse<HousekeepingTask[]>> {
    return this.api.doPost<ApiResponse<HousekeepingTask[]>>(APIPath.ZESTE_HOUSEKEEPING_LIST,
      { requestObject: { status: filter.status || undefined, type: filter.type || undefined } });
  }

  save(task: HousekeepingTask): Observable<ApiResponse<HousekeepingTask>> {
    return this.api.doPost<ApiResponse<HousekeepingTask>>(APIPath.ZESTE_HOUSEKEEPING_SAVE, { requestObject: task });
  }
}
