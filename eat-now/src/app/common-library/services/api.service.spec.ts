import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MatSnackBar, MatSnackBarConfig, MatSnackBarModule } from '@angular/material/snack-bar';
import { NgZone } from '@angular/core';

import { ApiError, ApiService, apiErrorStatus } from './api.service';
import { APIPath } from '../api-enum';
import { StorageKeys } from '../constants/storage-keys.constants';
import { environment } from '../../../environments/environment';

/** Shape of the data object passed to ToastComponent via MatSnackBarConfig.data */
type ToastData = { message: string; type: string; duration: number };

/** Retrieves the MatSnackBarConfig from the most recent openFromComponent call. */
function lastSnackConfig(spy: jasmine.SpyObj<MatSnackBar>): MatSnackBarConfig {
  return spy.openFromComponent.calls.mostRecent().args[1] as MatSnackBarConfig;
}

/** Retrieves the ToastData from the most recent openFromComponent call. */
function lastToastData(spy: jasmine.SpyObj<MatSnackBar>): ToastData {
  return lastSnackConfig(spy).data as ToastData;
}

describe('ApiService', () => {
  let service: ApiService;
  let httpMock: HttpTestingController;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let ngZone: NgZone;

  beforeEach(() => {
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['openFromComponent', 'dismiss']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, MatSnackBarModule],
      providers: [
        provideRouter([]),
        ApiService,
        { provide: MatSnackBar, useValue: snackBarSpy },
      ],
    });

    service = TestBed.inject(ApiService);
    httpMock = TestBed.inject(HttpTestingController);
    ngZone = TestBed.inject(NgZone);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  // ─── Creation ───────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── isOnline / online status ────────────────────────────────────────────────

  it('should report online status based on navigator.onLine initially', () => {
    expect(service.isOnline()).toBe(navigator.onLine);
  });

  it('should update onlineStatus to false when the offline event fires', fakeAsync(() => {
    ngZone.run(() => window.dispatchEvent(new Event('offline')));
    tick();
    expect(service.isOnline()).toBeFalse();
  }));

  it('should update onlineStatus to true when the online event fires after going offline', fakeAsync(() => {
    ngZone.run(() => window.dispatchEvent(new Event('offline')));
    tick();
    ngZone.run(() => window.dispatchEvent(new Event('online')));
    tick();
    expect(service.isOnline()).toBeTrue();
  }));

  // ─── getBaseURL ──────────────────────────────────────────────────────────────

  it('should return the base URL from environment', () => {
    expect(service.getBaseURL()).toBe(environment.apiBaseUrl);
  });

  // ─── doPostGetWithoutToken ───────────────────────────────────────────────────

  it('doPostGetWithoutToken should perform a GET without Authorization header', () => {
    const path = '/some/public/path';

    service.doPostGetWithoutToken(path).subscribe();

    const req = httpMock.expectOne(environment.apiBaseUrl + path);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({ success: true });
  });

  // ─── doPostGet ───────────────────────────────────────────────────────────────

  it('doPostGet should perform an authenticated GET with Bearer token', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, 'test-token-123');
    const path = '/zestecore/category/getAll';

    service.doPostGet(path).subscribe();

    const req = httpMock.expectOne(environment.apiBaseUrl + path);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-token-123');
    req.flush([]);
  });

  // ─── doPostWithOutToken ──────────────────────────────────────────────────────

  it('doPostWithOutToken should POST without Authorization header', () => {
    const payload = { key: 'value' };

    service.doPostWithOutToken(APIPath.AUTH_LOGIN, payload).subscribe();

    const req = httpMock.expectOne(environment.apiBaseUrl + APIPath.AUTH_LOGIN);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    expect(req.request.body).toBe(JSON.stringify(payload));
    req.flush({ success: true });
  });

  // ─── doPost ──────────────────────────────────────────────────────────────────

  it('doPost should include Bearer token from sessionStorage', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, 'my-auth-token');
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;
    const payload = { data: 'test' };

    service.doPost(APIPath.CREATE_CATEGORY, payload).subscribe();

    const req = httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer my-auth-token');
    req.flush({ success: true });
  });

  it('doPost should return offline error and NOT make an HTTP call when offline', () => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = false;
    let result: unknown;

    service.doPost(APIPath.CREATE_CATEGORY, {}).subscribe(res => (result = res));

    httpMock.expectNone(environment.apiBaseUrl + APIPath.CREATE_CATEGORY);
    expect(result).toEqual({ error: 'You are offline. Please check your internet connection.' });
    expect(snackBarSpy.openFromComponent).toHaveBeenCalledTimes(1);
  });

  it('doPost should show WARN snackbar when offline', () => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = false;

    service.doPost(APIPath.CREATE_CATEGORY, {}).subscribe();

    expect(lastToastData(snackBarSpy).type).toBe('WARN');
  });

  // ─── handleError ─────────────────────────────────────────────────────────────

  it('handleError should call openSnackBar with ERROR for non-401 HTTP errors', fakeAsync(() => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;
    const payload = { data: 'x' };

    service.doPost(APIPath.CREATE_CATEGORY, payload).subscribe({ error: () => {} });

    const req = httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY);
    req.flush({ message: 'Bad request' }, { status: 400, statusText: 'Bad Request' });
    tick();

    expect(snackBarSpy.openFromComponent).toHaveBeenCalledTimes(1);
    expect(lastToastData(snackBarSpy).type).toBe('ERROR');
    expect(lastToastData(snackBarSpy).message).toBe('Bad request');
  }));

  it('handleError should use httpErrorResponse.message when error body has no message', fakeAsync(() => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;

    service.doPost(APIPath.CREATE_CATEGORY, {}).subscribe({ error: () => {} });

    const req = httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY);
    req.flush(null, { status: 500, statusText: 'Internal Server Error' });
    tick();

    expect(snackBarSpy.openFromComponent).toHaveBeenCalled();
    expect(lastToastData(snackBarSpy).type).toBe('ERROR');
  }));

  it('handleError should not toast or refresh on 401 (no refresh endpoint; interceptor handles it)', fakeAsync(() => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;
    let caught: unknown;

    service.doPost(APIPath.CREATE_CATEGORY, {}).subscribe({ error: (e) => caught = e });

    const firstReq = httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY);
    firstReq.flush({ message: 'Session expired' }, { status: 401, statusText: 'Unauthorized' });
    tick();

    // httpMock.verify() in afterEach asserts no follow-up (refresh/retry) request was made.
    expect(snackBarSpy.openFromComponent).not.toHaveBeenCalled();
    expect(caught instanceof ApiError).toBeTrue();
    expect(apiErrorStatus(caught)).toBe(401);
  }));

  it('handleError should rethrow an ApiError carrying status, code and body', fakeAsync(() => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;
    let caught: ApiError | undefined;
    const body = { message: 'Record changed, reload', code: 'STALE_RECORD' };

    service.doPost(APIPath.CREATE_CATEGORY, {}).subscribe({ error: (e: ApiError) => caught = e });

    httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY)
      .flush(body, { status: 409, statusText: 'Conflict' });
    tick();

    expect(caught instanceof Error).toBeTrue();
    expect(caught?.name).toBe('ApiError');
    expect(caught?.message).toBe('Record changed, reload');
    expect(caught?.status).toBe(409);
    expect(caught?.code).toBe('STALE_RECORD');
    expect(caught?.body).toEqual(body);
    expect(lastToastData(snackBarSpy).message).toBe('Record changed, reload');
  }));

  it('handleError should not toast a 403 that carries a code (handled by interceptor)', fakeAsync(() => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;

    service.doPost(APIPath.CREATE_CATEGORY, {}).subscribe({ error: () => {} });

    httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY)
      .flush({ code: 'PASSWORD_CHANGE_REQUIRED' }, { status: 403, statusText: 'Forbidden' });
    tick();

    expect(snackBarSpy.openFromComponent).not.toHaveBeenCalled();
  }));

  it('handleError should toast a permission message for a 403 without code', fakeAsync(() => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;

    service.doPost(APIPath.CREATE_CATEGORY, {}).subscribe({ error: () => {} });

    httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    tick();

    expect(lastToastData(snackBarSpy).message).toBe('You do not have permission to do this.');
  }));

  it('handleError should not toast when the request is silent', fakeAsync(() => {
    (service as unknown as { onlineStatus: boolean }).onlineStatus = true;
    let caught: unknown;

    service.doPost(APIPath.CREATE_CATEGORY, {}, true).subscribe({ error: (e) => caught = e });

    httpMock.expectOne(environment.apiBaseUrl + APIPath.CREATE_CATEGORY)
      .flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });
    tick();

    expect(snackBarSpy.openFromComponent).not.toHaveBeenCalled();
    expect(apiErrorStatus(caught)).toBe(500);
  }));

  // ─── openSnackBar ────────────────────────────────────────────────────────────

  it('openSnackBar should call snackBar.openFromComponent with correct config data', () => {
    service.openSnackBar('Test message', 'SUCCESS');

    expect(snackBarSpy.openFromComponent).toHaveBeenCalledTimes(1);
    const config = lastSnackConfig(snackBarSpy);
    const data = lastToastData(snackBarSpy);
    expect(data.message).toBe('Test message');
    expect(data.type).toBe('SUCCESS');
    expect(data.duration).toBe(5000);
    expect(config.duration).toBe(5000);
    expect(config.horizontalPosition).toBe('center');
    expect(config.verticalPosition).toBe('bottom');
    expect(config.panelClass).toContain('zeste-toast-panel');
  });

  // ─── closeNotification ───────────────────────────────────────────────────────

  it('closeNotification should call snackBar.dismiss', () => {
    service.closeNotification();
    expect(snackBarSpy.dismiss).toHaveBeenCalledTimes(1);
  });

  // ─── downloadFile ────────────────────────────────────────────────────────────

  it('downloadFile should POST and return a Blob response', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, 'file-token');

    service.downloadFile(APIPath.FILE_DOWNLOAD, '/path/to/file.pdf').subscribe(blob => {
      expect(blob instanceof Blob).toBeTrue();
    });

    const req = httpMock.expectOne(environment.apiBaseUrl + APIPath.FILE_DOWNLOAD);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer file-token');
    req.flush(new Blob(['pdf content'], { type: 'application/pdf' }));
  });

  // ─── doPostParams ────────────────────────────────────────────────────────────

  it('doPostParams should send FormData with Authorization header', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, 'form-token');
    const formData = new FormData();
    formData.append('file', new Blob(['data']), 'test.csv');

    service.doPostParams(APIPath.FILE_UPLOAD, formData).subscribe();

    const req = httpMock.expectOne(environment.apiBaseUrl + APIPath.FILE_UPLOAD);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer form-token');
    req.flush({ success: true });
  });

  it('does not invite a blind retry when the gateway loses the reply to a save', () => {
    let message = '';
    service.doPost(APIPath.ROOM_CREATE, {}).subscribe({ error: (e: ApiError) => (message = e.message) });
    httpMock.expectOne(environment.apiBaseUrl + APIPath.ROOM_CREATE).flush('', { status: 502, statusText: 'Bad Gateway' });
    expect(message).toContain('check whether it was saved');
    expect(lastToastData(snackBarSpy).message).toBe(message);
  });

  // ─── createHttpOptions (private — tested indirectly) ─────────────────────────

  it('createHttpOptions without auth should set Content-Type but no Authorization', () => {
    service.doPostWithOutToken(APIPath.AUTH_LOGIN, {}).subscribe();

    const req = httpMock.expectOne(environment.apiBaseUrl + APIPath.AUTH_LOGIN);
    expect(req.request.headers.get('Content-Type')).toContain('application/json');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });
});
