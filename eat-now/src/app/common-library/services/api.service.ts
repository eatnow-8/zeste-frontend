import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, NgZone } from '@angular/core';
import {
  MatSnackBar,
  MatSnackBarConfig,
  MatSnackBarHorizontalPosition,
  MatSnackBarVerticalPosition,
} from '@angular/material/snack-bar';
import { ToastComponent } from '../../shared/toast/toast.component';
import { catchError, Observable, of, switchMap, throwError } from 'rxjs';
import { APIPath } from '../api-enum';
import { environment } from '../../../environments/environment';
import { TokenService } from './token.service';
import { StorageKeys } from '../constants/storage-keys.constants';

/** Shape of the refresh-token endpoint response. */
interface RefreshTokenResponse {
  success: boolean;
  token: string;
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
      const token = this.tokenService.getAccessToken();
      if (token) {
        headers = headers.set('Authorization', `Bearer ${token}`);
      }
      const clientId = this.tokenService.getClientId();
      if (clientId) {
        headers = headers.set('clientId', clientId);
        headers = headers.set('clientid', clientId);
        headers = headers.set('client-id', clientId); // Common naming convention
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
      .post<T>(apiURL, JSON.stringify(obj), { headers: this.createHttpOptions(true) })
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

  /** Handles HTTP errors; transparently retries the request once after refreshing a 401 token. */
  public handleError<T>(
    httpErrorResponse: HttpErrorResponse,
    endPath: APIPath,
    obj: unknown,
    silent = false,
  ): Observable<T> {
    if (httpErrorResponse.status === 401) {
      return this.refreshToken<RefreshTokenResponse>(APIPath.AUTH_REFRESH_TOKEN).pipe(
        switchMap(response => {
          if (response.success) {
            sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, response.token);
            return this.doPost<T>(endPath, obj, silent);
          } else {
            return throwError(() => new Error('refresh token generation failed.'));
          }
        }),
        catchError((error: HttpErrorResponse) => {
          this.handleTokenRefreshError(error);
          return throwError(() => new Error('refresh token generation failed.'));
        }),
      );
    } else if (!silent) {
      let errorMessage = 'An unexpected error occurred';
      if (httpErrorResponse.error && httpErrorResponse.error.message) {
        errorMessage = httpErrorResponse.error.message;
      } else if (httpErrorResponse.message) {
        errorMessage = httpErrorResponse.message;
      }
      this.openSnackBar(errorMessage, 'ERROR');
    }
    return throwError(() => new Error(httpErrorResponse.message));
  }

  private handleTokenRefreshError(error: HttpErrorResponse) {
    if (error.status === 498 || error.status === 0) {
      this.openSnackBar('Your session has expired. Please log in again.', 'ERROR');
    }
  }

  /** Displays a styled toast notification via the Material snack bar. */
  public openSnackBar(
    message: string,
    type: string,
    duration: number = 2500,
    vPosition: MatSnackBarVerticalPosition = 'bottom',
    hPosition: MatSnackBarHorizontalPosition = 'right',
  ) {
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

  /** Requests a new access token from the server using the stored refresh token. */
  public refreshToken<T = unknown>(endPath: string): Observable<T> {
    const storedRefreshToken = sessionStorage.getItem(StorageKeys.REFRESH_TOKEN) ?? '';
    const apiURL = this.getBaseURL() + endPath;
    const httpOptions = this.createHttpOptions(true).set('X-Api-Key', storedRefreshToken);
    return this.http.get<T>(apiURL, { headers: httpOptions });
  }
}
