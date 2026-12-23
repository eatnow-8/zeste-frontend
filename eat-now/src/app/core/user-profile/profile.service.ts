import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { SILENT_REQUEST } from '../../common-library/services/server-notice.service';

export interface Profile {
  username: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  /** data: URL */
  avatar: string | null;
  roles: string[] | null;
  active: boolean;
  emailNotifications: boolean;
  securityAlerts: boolean;
  twoFactorEnabled: boolean;
}

export type ProfileChanges = Partial<Pick<Profile, 'fullName' | 'phone' | 'avatar' | 'emailNotifications' | 'securityAlerts'>>;

/** The signed-in user's own account (UAM). */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly state = new BehaviorSubject<Profile | null>(null);
  readonly profile$ = this.state.asObservable();
  private owner = '';

  get current(): Profile | null {
    return this.state.value;
  }

  /** Fetches once per sign-in; a new token means a possibly different user, so the old profile is dropped. */
  load(token: string): void {
    if (!token || token === this.owner) return;
    this.owner = token;
    this.state.next(null);
    this.get(true).subscribe({ error: () => undefined });
  }

  get(silent = false): Observable<ApiResponse<Profile>> {
    return this.post<Profile>('/auth/profile/get', {}, silent).pipe(tap(r => this.keep(r)));
  }

  save(changes: ProfileChanges): Observable<ApiResponse<Profile>> {
    return this.post<Profile>('/auth/profile/save', changes).pipe(tap(r => this.keep(r)));
  }

  setupTwoFactor(password: string): Observable<ApiResponse<{ secret: string; uri: string }>> {
    return this.post('/auth/2fa/setup', { password });
  }

  enableTwoFactor(otp: string): Observable<ApiResponse<{ recoveryCodes: string[] }>> {
    return this.post<{ recoveryCodes: string[] }>('/auth/2fa/enable', { otp }).pipe(
      tap(r => {
        if (r?.success && this.current) this.state.next({ ...this.current, twoFactorEnabled: true });
      })
    );
  }

  disableTwoFactor(password: string, otp: string): Observable<ApiResponse<Profile>> {
    return this.post<Profile>('/auth/2fa/disable', { password, otp }).pipe(tap(r => this.keep(r)));
  }

  private keep(response: ApiResponse<Profile>): void {
    if (response?.success && response.data) this.state.next(response.data);
  }

  private post<T>(path: string, requestObject: unknown, silent = false): Observable<ApiResponse<T>> {
    return this.http.post<ApiResponse<T>>(`${environment.uamApiBaseUrl}${path}`, { requestObject }, {
      context: new HttpContext().set(SILENT_REQUEST, silent)
    });
  }
}
