import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

/** zestecore ReminderConfig: a saved setup. When enabled, the daily job sends its reminders; the message also starts a manual send. */
export interface ReminderSetup {
  id?: string;
  name: string;
  enabled: boolean;
  daysBeforeDue: number[];
  daysAfterDue: number[];
  template: string;
  updatedAt?: string | null;
}

/** A tenant with unpaid rent who can be reminded (ReminderServiceImpl.audience). */
export interface ReminderAudience {
  tenantId: string;
  tenantName: string;
  roomNumber?: string | null;
  dueAmount: number;
  dueDate: string;
  /** False when the tenant has no login, so there is nobody to notify. */
  canNotify: boolean;
}

export type ReminderSendStatus = 'SCHEDULED' | 'SENDING' | 'SENT' | 'CANCELLED';

/** zestecore ReminderSend: a reminder sent by hand or scheduled. */
export interface ReminderSend {
  id: string;
  setupId?: string | null;
  setupName?: string | null;
  message: string;
  allTenants: boolean;
  tenantIds: string[];
  status: ReminderSendStatus;
  scheduledFor?: string | null;
  sentAt?: string | null;
  sentCount: number;
  skippedCount: number;
  resendOf?: string | null;
  createdAt: string;
}

export interface SendReminder {
  setupId?: string | null;
  message: string;
  allTenants: boolean;
  tenantIds: string[];
  /** yyyy-MM-ddTHH:mm in the future; empty = send now. */
  scheduledFor?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ReminderService {
  private readonly api = inject(ApiService);

  setups(): Observable<ApiResponse<ReminderSetup[]>> {
    return this.api.doPost<ApiResponse<ReminderSetup[]>>(APIPath.ZESTE_REMINDERS_SETUPS, { requestObject: {} });
  }

  saveSetup(s: ReminderSetup): Observable<ApiResponse<ReminderSetup>> {
    return this.api.doPost<ApiResponse<ReminderSetup>>(APIPath.ZESTE_REMINDERS_SETUPS_SAVE, { requestObject: s });
  }

  deleteSetup(id: string): Observable<ApiResponse<null>> {
    return this.api.doPost<ApiResponse<null>>(APIPath.ZESTE_REMINDERS_SETUPS_DELETE, { requestObject: { id } });
  }

  audience(): Observable<ApiResponse<ReminderAudience[]>> {
    return this.api.doPost<ApiResponse<ReminderAudience[]>>(APIPath.ZESTE_REMINDERS_AUDIENCE, { requestObject: {} });
  }

  /** Sends now, or schedules when scheduledFor is set. */
  send(r: SendReminder): Observable<ApiResponse<ReminderSend>> {
    return this.api.doPost<ApiResponse<ReminderSend>>(APIPath.ZESTE_REMINDERS_SEND, { requestObject: r });
  }

  sends(): Observable<ApiResponse<ReminderSend[]>> {
    return this.api.doPost<ApiResponse<ReminderSend[]>>(APIPath.ZESTE_REMINDERS_SENDS, { requestObject: {} });
  }

  cancel(id: string): Observable<ApiResponse<ReminderSend>> {
    return this.api.doPost<ApiResponse<ReminderSend>>(APIPath.ZESTE_REMINDERS_SENDS_CANCEL, { requestObject: { id } });
  }

  resend(id: string): Observable<ApiResponse<ReminderSend>> {
    return this.api.doPost<ApiResponse<ReminderSend>>(APIPath.ZESTE_REMINDERS_SENDS_RESEND, { requestObject: { id } });
  }
}
