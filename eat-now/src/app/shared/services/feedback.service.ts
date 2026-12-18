import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type FeedbackKind = 'FEEDBACK' | 'REFERRAL';
export type ReferralStatus = 'NEW' | 'JOINED' | 'REWARDED';

/** zestecore FeedbackEntry: feedback fills tenant/rating/comment, a referral fills the referrer/referred/status fields. */
export interface FeedbackEntry {
  id?: string;
  kind: FeedbackKind;
  tenantId?: string | null;
  tenantName?: string | null;
  /** Small picture of the tenant, when they set one. */
  tenantThumb?: string | null;
  rating?: number | null;
  comment?: string | null;
  referrerTenantId?: string | null;
  referrerName?: string | null;
  referredName?: string | null;
  referredPhone?: string | null;
  status?: ReferralStatus | null;
  rewardNote?: string | null;
  createdAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly api = inject(ApiService);

  list(kind: FeedbackKind | ''): Observable<ApiResponse<FeedbackEntry[]>> {
    return this.api.doPost<ApiResponse<FeedbackEntry[]>>(APIPath.ZESTE_FEEDBACK_LIST,
      { requestObject: { kind: kind || undefined } });
  }

  myList(): Observable<ApiResponse<FeedbackEntry[]>> {
    return this.api.doPost<ApiResponse<FeedbackEntry[]>>(APIPath.ZESTE_FEEDBACK_MY_LIST, { requestObject: {} });
  }

  mySave(entry: Partial<FeedbackEntry>): Observable<ApiResponse<FeedbackEntry>> {
    return this.api.doPost<ApiResponse<FeedbackEntry>>(APIPath.ZESTE_FEEDBACK_MY_SAVE, { requestObject: entry });
  }

  save(entry: FeedbackEntry): Observable<ApiResponse<FeedbackEntry>> {
    return this.api.doPost<ApiResponse<FeedbackEntry>>(APIPath.ZESTE_FEEDBACK_SAVE, { requestObject: entry });
  }
}
