import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, NgZone } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ToastComponent } from '../../shared/toast/toast.component';
import { catchError, Observable, of, switchMap, throwError } from 'rxjs';
import { APIPath } from '../api-enum';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ApiService {

  public isCollapsed = true;
  private onlineStatus: boolean = navigator.onLine;

  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private http: HttpClient,
    private ngZone: NgZone,
    // public idleService: IdleService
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
      const token = sessionStorage.getItem('zeste_access_token');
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
  public doPostGetWithoutToken(endPath: string): Observable<any> {
    const apiURL = this.getBaseURL() + endPath;
    return this.http.get(apiURL, { headers: this.createHttpOptions() });
  }

  /** Performs an unauthenticated POST request to the given API path. */
  public doPostWithOutToken(endPath: APIPath, obj: any): Observable<any> {
    const apiURL = this.getBaseURL() + endPath;
    return this.http.post(apiURL, JSON.stringify(obj), { headers: this.createHttpOptions() })
      .pipe(catchError(err => this.handleError(err, endPath, obj)));
  }

  /** Performs an authenticated GET request to the given path. */
  public doPostGet(endPath: string): Observable<any> {
    const apiURL = this.getBaseURL() + endPath;
    return this.http.get(apiURL, { headers: this.createHttpOptions(true) });
  }

  /** Posts a file path to the API and returns the response as a downloadable Blob. */
  public downloadFile(endPath: APIPath, filePath: any): Observable<Blob> {
    const apiURL = this.getBaseURL() + endPath;
    const httpOptions = {
      headers: this.createHttpOptions(true).set('Accept', '*/*'),
      responseType: 'blob' as 'json'
    };
    return this.http.post(apiURL, filePath, httpOptions) as Observable<Blob>;
  }

  /** Performs an authenticated POST request; shows an offline warning if no network is available. */
  public doPost(endPath: APIPath, obj: any): Observable<any> {
    if (!this.isOnline()) {
      this.openSnackBar('You are offline. Please check your internet connection.', 'WARN', 3000);
      return of({ error: 'You are offline. Please check your internet connection.' });
    }

    const apiURL = this.getBaseURL() + endPath;
    return this.http.post(apiURL, JSON.stringify(obj), { headers: this.createHttpOptions(true) })
      .pipe(catchError(err => this.handleError(err, endPath, obj)));
  }



  /** Performs an authenticated multipart POST request using FormData. */
  doPostParams(endPath: APIPath, formData: FormData): Observable<any> {
    let token: string;
    token = sessionStorage.getItem('zeste_access_token')!;
    token = 'Bearer ' + token;
    const apiURL = this.getBaseURL() + endPath;
    const baseUrl = window.location.href.split('/#/')[0];
    let httpOptions = new HttpHeaders();
    if (baseUrl.includes('localhost')) {
      httpOptions = new HttpHeaders({ Authorization: token });
    } else {
      httpOptions = new HttpHeaders({ Authorization: token });
    }
    return this.http.post(`${apiURL}`, formData, { headers: httpOptions }).pipe(catchError(err => this.handleError(err, endPath, formData)))
  }

  /** Handles HTTP errors; transparently retries the request once after refreshing a 401 token. */
  public handleError(httpErrorResponse: HttpErrorResponse, endPath: APIPath, obj: any): Observable<any> {
    if (httpErrorResponse.status === 401) {
      return this.refreshToken(APIPath.REFRESH_TOKEN).pipe(
        switchMap((response) => {
          if (response.success) {
            sessionStorage.setItem('zeste_access_token', response.token);
            return this.doPost(endPath, obj);
          } else {
            return throwError(() => new Error('refresh token generation failed.'));
          }
        }),
        catchError((error: HttpErrorResponse) => {
          this.handleTokenRefreshError(error);
          return throwError(() => new Error('refresh token generation failed.'));
        })
      );
    } else {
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
  public openSnackBar(message: string, type: string, duration: number = 2500, vPosition: any = 'bottom', hPosition: any = 'right') {
    const config = new MatSnackBarConfig();
    config.politeness = 'assertive';
    config.duration = duration;
    config.horizontalPosition = hPosition;
    config.verticalPosition = vPosition;
    config.panelClass = ['zeste-toast-panel'];
    config.data = { message, type: type as any, duration };
    this.snackBar.openFromComponent(ToastComponent, config);
  }



  /** Programmatically dismisses the currently visible snack bar notification. */
  public closeNotification() {
    this.snackBar.dismiss();
  }

  /** Requests a new access token from the server using the stored refresh token. */
  public refreshToken(endPath: string): Observable<any> {
    const refreshToken = sessionStorage.getItem('refresh-token')!;
    const apiURL = this.getBaseURL() + endPath;
    const httpOptions = this.createHttpOptions(true).set('X-Api-Key', refreshToken);
    return this.http.get(apiURL, { headers: httpOptions });
  }

}
