import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type ReminderChannel = 'WHATSAPP' | 'SMS' | 'EMAIL';

/** zestecore ReminderConfig. */
export interface ReminderConfig {
  enabled: boolean;
  daysBeforeDue: number[];
  daysAfterDue: number[];
  channel: ReminderChannel;
  template: string;
}

/** One resident who would be reminded today (ReminderServiceImpl.preview). */
export interface ReminderPreviewRow {
  tenantId: string;
  tenantName: string;
  phone?: string | null;
  roomNumber?: string | null;
  dueDate: string;
  dueAmount: number;
  status: string;
  rule: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ReminderService {
  private readonly api = inject(ApiService);

  getConfig(): Observable<ApiResponse<ReminderConfig>> {
    return this.api.doPost<ApiResponse<ReminderConfig>>(APIPath.ZESTE_REMINDERS_CONFIG_GET, { requestObject: {} });
  }

  saveConfig(config: ReminderConfig): Observable<ApiResponse<ReminderConfig>> {
    return this.api.doPost<ApiResponse<ReminderConfig>>(APIPath.ZESTE_REMINDERS_CONFIG_SAVE, { requestObject: config });
  }

  preview(): Observable<ApiResponse<ReminderPreviewRow[]>> {
    return this.api.doPost<ApiResponse<ReminderPreviewRow[]>>(APIPath.ZESTE_REMINDERS_PREVIEW, { requestObject: {} });
  }

  /** Sends today's reminders now (in-app); data.sent is how many residents were newly reminded. */
  sendNow(): Observable<ApiResponse<{ sent: number }>> {
    return this.api.doPost<ApiResponse<{ sent: number }>>(APIPath.ZESTE_REMINDERS_SEND_NOW, { requestObject: {} });
  }
}
