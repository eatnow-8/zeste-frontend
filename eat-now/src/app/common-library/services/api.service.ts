import { HttpClient, HttpContext, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, NgZone } from '@angular/core';
import {
  MatSnackBar,
  MatSnackBarConfig,
  MatSnackBarHorizontalPosition,
  MatSnackBarVerticalPosition,
} from '@angular/material/snack-bar';
import { ToastComponent } from '../../shared/toast/toast.component';
import { catchError, Observable, of, throwError } from 'rxjs';
import { APIPath } from '../api-enum';
import { environment } from '../../../environments/environment';
import { TokenService } from './token.service';
import { ServerNoticeService, SILENT_REQUEST } from './server-notice.service';

/**
 * Error re-thrown by ApiService. Still an `Error` (message = the server's message), but keeps the
 * HTTP status and the backend error code so screens can react to e.g. 400 "search not enabled",
 * 404, or 409 "stale record — reload".
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly body: unknown;

  constructor(response: HttpErrorResponse) {
    super(response.error?.message || response.message);
    this.name = 'ApiError';
    this.status = response.status;
    this.code = response.error?.code;
    this.body = response.error;
  }
}

/** Status of an error from ApiService (0 when unknown). */
export function apiErrorStatus(err: unknown): number {
  return err instanceof ApiError ? err.status : 0;
}

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  public isCollapsed = true;
  private onlineStatus: boolean = navigator.onLine;

  constructor(
    private snackBar: MatSnackBar,
    private http: HttpClient,
    private ngZone: NgZone,
    private tokenService: TokenService,
    private serverNotice: ServerNoticeService,
  ) {
    window.addEventListener('online', () => this.updateOnlineStatus(true));
    window.addEventListener('offline', () => this.updateOnlineStatus(false));
  }

  private updateOnlineStatus(isOnline: boolean) {
    this.ngZone.run(() => {
      this.onlineStatus = isOnline;
    });
  }

  /** Returns true if the browser currently has a network connection. */
  isOnline(): boolean {
    return this.onlineStatus;
  }

  private createHttpOptions(withAuth: boolean = false): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json; charset=utf-8' });
    if (withAuth) {
      // Tenant and branch are taken from the JWT on the backend; no client-id headers are needed.
      const token = this.tokenService.getAccessToken();
      if (token) {
        headers = headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return headers;
  }

  /** Returns the base API URL from the current environment configuration. */
  public getBaseURL(): string {
    return environment.apiBaseUrl;
  }

  /** Performs an unauthenticated GET request to the given path. */
  public doPostGetWithoutToken<T = unknown>(endPath: string): Observable<T> {
    const apiURL = this.getBaseURL() + endPath;
    return this.http.get<T>(apiURL, { headers: this.createHttpOptions() });
  }

  /** Performs an unauthenticated POST request to the given API path. */
  public doPostWithOutToken<T = unknown>(endPath: APIPath, obj: unknown): Observable<T> {
    const apiURL = this.getBaseURL() + endPath;
    return this.http
      .post<T>(apiURL, JSON.stringify(obj), { headers: this.createHttpOptions() })
      .pipe(catchError(err => this.handleError<T>(err, endPath, obj)));
  }

  /** Performs an authenticated GET request to the given path. */
  public doPostGet<T = unknown>(endPath: string): Observable<T> {
    const apiURL = this.getBaseURL() + endPath;
    return this.http.get<T>(apiURL, { headers: this.createHttpOptions(true) });
  }

  /** Posts a file path to the API and returns the response as a downloadable Blob. */
  public downloadFile(endPath: APIPath, filePath: string): Observable<Blob> {
    const apiURL = this.getBaseURL() + endPath;
    const httpOptions = {
      headers: this.createHttpOptions(true).set('Accept', '*/*'),
      responseType: 'blob' as 'json',
    };
    return this.http.post(apiURL, filePath, httpOptions) as Observable<Blob>;
  }

  /**
   * Performs an authenticated POST request; shows an offline warning if no network is available.
   * Pass `silent: true` for non-critical, background requests (e.g. optional filter lookups)
   * where a failure shouldn't interrupt the user with an error toast.
   */
  public doPost<T = unknown>(endPath: APIPath, obj: unknown, silent = false): Observable<T> {
    if (!this.isOnline()) {
      this.openSnackBar('You are offline. Please check your internet connection.', 'WARN', 3000);
      return of({ error: 'You are offline. Please check your internet connection.' } as T);
    }

    const apiURL = this.getBaseURL() + endPath;
    return this.http
      .post<T>(apiURL, JSON.stringify(obj), {
        headers: this.createHttpOptions(true),
        context: new HttpContext().set(SILENT_REQUEST, silent),
      })
      .pipe(catchError(err => this.handleError<T>(err, endPath, obj, silent)));
  }

  /** Performs an authenticated multipart POST request using FormData. */
  doPostParams<T = unknown>(endPath: APIPath, formData: FormData): Observable<T> {
    const token = this.tokenService.getBearerToken();
    const apiURL = this.getBaseURL() + endPath;
    const httpOptions = new HttpHeaders({ Authorization: token });
    return this.http
      .post<T>(apiURL, formData, { headers: httpOptions })
      .pipe(catchError(err => this.handleError<T>(err, endPath, formData)));
  }

  /**
   * Handles HTTP errors.
   * 401 (session over), 403 with a `code` (password change / plan upgrade) and 429 are
   * already handled and announced by AuthInterceptor, so they are not toasted again here.
   * The backend has no refresh-token endpoint: tokens last 1 hour, then the user logs in again.
   */
  public handleError<T>(
    httpErrorResponse: HttpErrorResponse,
    _endPath: APIPath,
    _obj: unknown,
    silent = false,
  ): Observable<T> {
    const handledByInterceptor =
      httpErrorResponse.status === 401 ||
      httpErrorResponse.status === 429 ||
      (httpErrorResponse.status === 403 && !!httpErrorResponse.error?.code);

    if (!silent && !handledByInterceptor) {
      let errorMessage = 'An unexpected error occurred';
      if (httpErrorResponse.status === 0) {
        errorMessage = 'Unable to reach the server. Please try again.';
      } else if (httpErrorResponse.status === 403) {
        errorMessage = 'You do not have permission to do this.';
      } else if (httpErrorResponse.error && httpErrorResponse.error.message) {
        errorMessage = httpErrorResponse.error.message;
      } else if (httpErrorResponse.message) {
        errorMessage = httpErrorResponse.message;
      }
      this.openSnackBar(errorMessage, 'ERROR');
    }
    return throwError(() => new ApiError(httpErrorResponse));
  }

  /** Displays a styled toast notification via the Material snack bar. */
  public openSnackBar(
    message: string,
    type: string,
    duration: number = 2500,
    vPosition: MatSnackBarVerticalPosition = 'bottom',
    hPosition: MatSnackBarHorizontalPosition = 'right',
  ) {
    // Keep the backend's specific reason on screen instead of a generic follow-up error.
    if (type === 'ERROR' && this.serverNotice.shouldSuppressGeneric()) {
      return;
    }
    const config = new MatSnackBarConfig();
    config.politeness = 'assertive';
    config.duration = duration;
    config.horizontalPosition = hPosition;
    config.verticalPosition = vPosition;
    config.panelClass = ['zeste-toast-panel'];
    config.data = { message, type, duration };
    this.snackBar.openFromComponent(ToastComponent, config);
  }

  /** Programmatically dismisses the currently visible snack bar notification. */
  public closeNotification() {
    this.snackBar.dismiss();
  }
}
