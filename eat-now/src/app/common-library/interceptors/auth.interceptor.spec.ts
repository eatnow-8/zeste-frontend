import { ServerNoticeService } from '../services/server-notice.service';
import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController
} from '@angular/common/http/testing';
import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpErrorResponse
} from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { Router } from '@angular/router';

import { AuthInterceptor } from './auth.interceptor';
import { TokenService } from '../services/token.service';

describe('AuthInterceptor', () => {
  let httpMock: HttpTestingController;
  let httpClient: HttpClient;
  let tokenServiceSpy: jasmine.SpyObj<TokenService>;
  let routerSpy: jasmine.SpyObj<Router>;

  // A protected endpoint used throughout the tests
  const PROTECTED_URL = 'http://test.api/zestecore/category/getAll';

  beforeEach(() => {
    tokenServiceSpy = jasmine.createSpyObj('TokenService', [
      'getAccessToken',
      'clearAllTokens'
    ]);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule],
      providers: [
        {
          provide: HTTP_INTERCEPTORS,
          useClass: AuthInterceptor,
          multi: true
        },
        { provide: TokenService, useValue: tokenServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ServerNoticeService, useValue: jasmine.createSpyObj('ServerNoticeService', ['warn', 'error', 'shouldSuppressGeneric']) }
      ]
    });

    httpMock = TestBed.inject(HttpTestingController);
    httpClient = TestBed.inject(HttpClient);
  });

  afterEach(() => {
    httpMock.verify();
  });

  // ─── Creation ──────────────────────────────────────────────────────────────

  it('should be created via HTTP_INTERCEPTORS token', () => {
    const interceptors = TestBed.inject(HTTP_INTERCEPTORS);
    const authInterceptor = interceptors.find(i => i instanceof AuthInterceptor);
    expect(authInterceptor).toBeTruthy();
  });

  // ─── Bearer token injection ──────────────────────────────────────────────────

  it('should add Authorization Bearer header when a token exists', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('valid-jwt-token');

    httpClient.get(PROTECTED_URL).subscribe();

    const req = httpMock.expectOne(PROTECTED_URL);
    expect(req.request.headers.get('Authorization')).toBe('Bearer valid-jwt-token');
    req.flush({});
  });

  it('should NOT add Authorization header when no token is available', () => {
    tokenServiceSpy.getAccessToken.and.returnValue(null);

    httpClient.get(PROTECTED_URL).subscribe();

    const req = httpMock.expectOne(PROTECTED_URL);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  // ─── Public endpoint bypass ───────────────────────────────────────────────────

  it('should skip adding auth header for /auth/login endpoint', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('should-not-be-used');
    const publicUrl = 'http://test.api/auth/login';

    httpClient.post(publicUrl, {}).subscribe();

    const req = httpMock.expectOne(publicUrl);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({ success: true });
  });

  it('should skip auth header for /auth/change-password endpoint', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('token-abc');
    const publicUrl = 'http://test.api/auth/change-password';

    httpClient.post(publicUrl, {}).subscribe();

    const req = httpMock.expectOne(publicUrl);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({ success: true });
  });

  it('should skip auth header for /auth/forgot-password endpoint', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('token-abc');
    const publicUrl = 'http://test.api/auth/forgot-password';

    httpClient.post(publicUrl, {}).subscribe();

    const req = httpMock.expectOne(publicUrl);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({ success: true });
  });

  it('should add the auth header for non-public auth endpoints (v2 has no reset-password endpoint)', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('token-abc');
    const url = 'http://test.api/auth/reset-password';

    httpClient.post(url, {}).subscribe();

    const req = httpMock.expectOne(url);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-abc');
    req.flush({ success: true });
  });

  // ─── 401 handling ────────────────────────────────────────────────────────────

  it('should call tokenService.clearAllTokens on 401 response', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('expired-token');

    httpClient.get(PROTECTED_URL).subscribe({ error: () => {} });

    const req = httpMock.expectOne(PROTECTED_URL);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(tokenServiceSpy.clearAllTokens).toHaveBeenCalledTimes(1);
  });

  it('should navigate to /auth/login on 401 response', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('expired-token');

    httpClient.get(PROTECTED_URL).subscribe({ error: () => {} });

    const req = httpMock.expectOne(PROTECTED_URL);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
    expect(TestBed.inject(ServerNoticeService).warn).toHaveBeenCalledWith('Your session has ended. Please sign in again.');
  });

  it('should re-throw the original error after handling 401', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('expired-token');
    let caughtError: HttpErrorResponse | undefined;

    httpClient.get(PROTECTED_URL).subscribe({
      error: (err: HttpErrorResponse) => (caughtError = err)
    });

    const req = httpMock.expectOne(PROTECTED_URL);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(caughtError).toBeDefined();
    expect(caughtError!.status).toBe(401);
  });

  it('should NOT call clearAllTokens for non-401 errors (e.g. 500)', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('valid-token');

    httpClient.get(PROTECTED_URL).subscribe({ error: () => {} });

    const req = httpMock.expectOne(PROTECTED_URL);
    req.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });

    expect(tokenServiceSpy.clearAllTokens).not.toHaveBeenCalled();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  // ─── Pass-through for successful requests ────────────────────────────────────

  it('should pass the response through unchanged for 2xx requests', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('valid-token');
    const mockData = [{ id: 1, name: 'Category A' }];
    let result: any;

    httpClient.get(PROTECTED_URL).subscribe(data => (result = data));

    const req = httpMock.expectOne(PROTECTED_URL);
    req.flush(mockData);

    expect(result).toEqual(mockData);
  });

  // ─── Request cloning integrity ──────────────────────────────────────────────

  it('should not mutate the original request object when adding headers', () => {
    tokenServiceSpy.getAccessToken.and.returnValue('clone-test-token');
    let interceptedUrl: string | undefined;

    httpClient.get(PROTECTED_URL, { params: { page: '1' } }).subscribe();

    const req = httpMock.expectOne(r => r.url === PROTECTED_URL);
    interceptedUrl = req.request.url;
    expect(interceptedUrl).toBe(PROTECTED_URL);
    expect(req.request.params.get('page')).toBe('1');
    req.flush({});
  });
});
