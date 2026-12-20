import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

/** Same keys as zestecore FeatureKeys. A module is off for a hostel until its owner switches it on. */
export type FeatureKey =
  | 'UTILITY_BILLING' | 'AGREEMENTS' | 'VISITORS' | 'MESS_ATTENDANCE' | 'ENQUIRIES' | 'HOUSEKEEPING'
  | 'STAFF_ATTENDANCE' | 'GST_INVOICES' | 'FEEDBACK' | 'REMINDERS' | 'ROOM_RULES';

export interface FeatureState {
  enabled: string[];
  /** Key to display name, in display order. */
  available: Record<string, string>;
  /** In the product but not in the owner's plan: key to display name. */
  locked?: Record<string, string>;
  planName?: string;
}

/** Which optional modules the signed-in hostel uses. Menus and screens of those modules check it. */
@Injectable({ providedIn: 'root' })
export class FeatureService {
  private readonly api = inject(ApiService);
  private readonly enabledSubject = new BehaviorSubject<string[]>([]);
  private planFeatureCount = 0;

  /** Switched-on keys; empty until loaded. */
  readonly enabled$ = this.enabledSubject.asObservable();

  /** True when the plan includes at least one hostel feature (false until loaded). */
  get planHasFeatures(): boolean { return this.planFeatureCount > 0; }

  isEnabled(key: string): boolean {
    return this.enabledSubject.value.includes(key);
  }

  /** Reads the caller's hostel (branch's own list, else its owner's). Call after sign-in. */
  load(): Observable<ApiResponse<FeatureState>> {
    return this.api.doPost<ApiResponse<FeatureState>>(APIPath.ZESTE_FEATURES_GET, { requestObject: {} })
      .pipe(tap(res => { if (res.success && res.data) { // Only a server that knows plans sends `locked`; an older one lists every feature, so it counts as none.
        this.planFeatureCount = res.data.locked === undefined ? 0 : Object.keys(res.data.available ?? {}).length; this.enabledSubject.next(res.data.enabled ?? []); } }));
  }

  save(enabled: string[]): Observable<ApiResponse<FeatureState>> {
    return this.api.doPost<ApiResponse<FeatureState>>(APIPath.ZESTE_FEATURES_SAVE, { requestObject: { enabled } })
      .pipe(tap(res => { if (res.success && res.data) { // Only a server that knows plans sends `locked`; an older one lists every feature, so it counts as none.
        this.planFeatureCount = res.data.locked === undefined ? 0 : Object.keys(res.data.available ?? {}).length; this.enabledSubject.next(res.data.enabled ?? []); } }));
  }
}
