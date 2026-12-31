import { ServerNoticeService } from '../common-library/services/server-notice.service';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController
} from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Router } from '@angular/router';
import { MatDialogModule } from '@angular/material/dialog';

import { LoginService } from './login.service';
import { environment } from '../../environments/environment';
import { LoginResponse, ChangePasswordResponse } from './models/auth.models';
import { StorageKeys } from '../common-library/constants/storage-keys.constants';

// ─── JWT helpers ─────────────────────────────────────────────────────────────

function buildJwt(payload: object): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
  return `${header}.${body}.fake-signature`;
}

function futureExp(offsetSeconds = 3600): number {
  return Math.floor(Date.now() / 1000) + offsetSeconds;
}

function pastExp(offsetSeconds = 3600): number {
  return Math.floor(Date.now() / 1000) - offsetSeconds;
}

/** Cancels the auto-logout timer a successful login schedules (fakeAsync requires an empty queue). */
function stopTokenMonitoring(svc: LoginService): void {
  clearTimeout((svc as unknown as { expirationTimer: ReturnType<typeof setTimeout> }).expirationTimer);
}

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('LoginService', () => {
  let service: LoginService;
  let httpMock: HttpTestingController;
  let router: Router;

  const LOGIN_URL = `${environment.uamApiBaseUrl}/auth/login`;
  const CHANGE_PWD_URL = `${environment.uamApiBaseUrl}/auth/change-password`;
  const FORGOT_PWD_URL = `${environment.uamApiBaseUrl}/auth/forgot-password`;

  const validToken = buildJwt({
    sub: 'john.doe',
    roles: ['ROLE_ADMIN', 'ROLE_USER'],
    clientId: 'client-001',
    childId: 'child-001',
    iat: Math.floor(Date.now() / 1000),
    exp: futureExp()
  });

  const expiredToken = buildJwt({
    sub: 'jane.doe',
    roles: ['ROLE_USER'],
    clientId: 'client-002',
    iat: pastExp(7200),
    exp: pastExp()
  });

  function seedUserSession(overrides: object = {}): void {
    const session = {
      username: 'john.doe',
      token: validToken,
      roles: ['ROLE_ADMIN'],
      clientId: 'client-001',
      issuedAt: new Date().toISOString(),
      expiresAt: new Date().toISOString(),
      forcePasswordChange: false,
      ...overrides
    };
    sessionStorage.setItem(StorageKeys.USER_SESSION, JSON.stringify(session));
  }

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule, MatDialogModule],
      providers: [LoginService]
    });

    service = TestBed.inject(LoginService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.stub();
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  // ─── Creation ────────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── isUserLoggedIn ──────────────────────────────────────────────────────────

  it('should return false when no token is stored', () => {
    sessionStorage.clear();
    expect(service.isUserLoggedIn()).toBeFalse();
  });

  it('should return true when a valid non-expired access token is stored', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, validToken);
    expect(service.isUserLoggedIn()).toBeTrue();
  });

  it('should return false when only an expired access token is stored', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, expiredToken);
    expect(service.isUserLoggedIn()).toBeFalse();
  });

  it('should return true when only the temp token is valid and access token is absent', () => {
    sessionStorage.setItem(StorageKeys.TEMP_TOKEN, validToken);
    expect(service.isUserLoggedIn()).toBeTrue();
  });

  it('should return false when stored token is a malformed string', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, 'not.a.valid.jwt');
    expect(service.isUserLoggedIn()).toBeFalse();
  });

  // ─── authState$ ──────────────────────────────────────────────────────────────

  it('authState$ should emit true on subscribe when a valid token is already stored', (done) => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, validToken);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule, MatDialogModule],
      providers: [LoginService]
    });
    const freshService = TestBed.inject(LoginService);
    const freshHttpMock = TestBed.inject(HttpTestingController);

    freshService.authState$.subscribe(state => {
      expect(state).toBeTrue();
      freshHttpMock.verify();
      done();
    });
  });

  it('authState$ should emit false after logout()', (done) => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, validToken);
    let emitCount = 0;

    service.authState$.subscribe(state => {
      emitCount++;
      if (emitCount === 2) {
        expect(state).toBeFalse();
        done();
      }
    });

    service.logout();
  });

  // ─── loading$ ────────────────────────────────────────────────────────────────

  it('loading$ should emit true when a login request is in-flight', fakeAsync(() => {
    const states: boolean[] = [];
    service.loading$.subscribe(s => states.push(s));

    service.login('user', 'pass').subscribe({ error: () => {} });
    expect(states).toContain(true);

    const req = httpMock.expectOne(LOGIN_URL);
    req.flush({ success: false, data: null, message: 'err', status: 500 },
      { status: 500, statusText: 'Server Error' });
    tick();

    expect(states[states.length - 1]).toBeFalse();
  }));

  // ─── login() ─────────────────────────────────────────────────────────────────

  it('login() should POST credentials to the correct endpoint', () => {
    service.login('user', 'pass').subscribe({ error: () => {} });

    const req = httpMock.expectOne(LOGIN_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.requestObject.username).toBe('user');
    expect(req.request.body.requestObject.password).toBe('pass');
    req.flush({ success: false, data: null, message: '', status: 401 });
  });

  it('login() should set Content-Type header', () => {
    service.login('user', 'pass').subscribe({ error: () => {} });

    const req = httpMock.expectOne(LOGIN_URL);
    expect(req.request.headers.get('Content-Type')).toContain('application/json');
    req.flush({ success: false, data: null, message: '', status: 401 });
  });

  it('login() should store access token and user session on successful response', fakeAsync(() => {
    const response: LoginResponse = {
      success: true, status: 200, message: 'OK',
      data: { token: validToken, forcePasswordChange: false, roles: ['ROLE_ADMIN'] }
    };

    service.login('john.doe', 'secret').subscribe();
    httpMock.expectOne(LOGIN_URL).flush(response);
    tick();

    expect(sessionStorage.getItem(StorageKeys.ACCESS_TOKEN)).toBe(validToken);
    expect(sessionStorage.getItem(StorageKeys.USER_SESSION)).not.toBeNull();

    stopTokenMonitoring(service);
  }));

  it('login() should store temp token alongside access token', fakeAsync(() => {
    const response: LoginResponse = {
      success: true, status: 200, message: 'OK',
      data: { token: validToken, forcePasswordChange: false, roles: [] }
    };

    service.login('john.doe', 'secret').subscribe();
    httpMock.expectOne(LOGIN_URL).flush(response);
    tick();

    expect(sessionStorage.getItem(StorageKeys.TEMP_TOKEN)).toBe(validToken);

    stopTokenMonitoring(service);
  }));

  it('login() should set forcePasswordChange flag when server requires it', fakeAsync(() => {
    const response: LoginResponse = {
      success: true, status: 200, message: 'OK',
      data: { token: validToken, forcePasswordChange: true, roles: [] }
    };

    service.login('john.doe', 'temp123').subscribe();
    httpMock.expectOne(LOGIN_URL).flush(response);
    tick();

    expect(sessionStorage.getItem(StorageKeys.FORCE_PASSWORD_CHANGE)).toBe('true');
    // Kept in memory only (for the change-password screen), never in storage.
    expect(service.getLoginPassword()).toBe('temp123');
    expect(sessionStorage.getItem(StorageKeys.LOGIN_PWD)).toBeNull();

    stopTokenMonitoring(service);
  }));

  it('login() should NOT set forcePasswordChange flag when it is false', fakeAsync(() => {
    const response: LoginResponse = {
      success: true, status: 200, message: 'OK',
      data: { token: validToken, forcePasswordChange: false, roles: [] }
    };

    service.login('john.doe', 'pass').subscribe();
    httpMock.expectOne(LOGIN_URL).flush(response);
    tick();

    expect(sessionStorage.getItem(StorageKeys.FORCE_PASSWORD_CHANGE)).toBeNull();

    stopTokenMonitoring(service);
  }));

  it('login() should not keep the login password when no password change is forced', fakeAsync(() => {
    const response: LoginResponse = {
      success: true, status: 200, message: 'OK',
      data: { token: validToken, forcePasswordChange: false, roles: [] }
    };

    service.login('user', 'mypassword').subscribe();
    httpMock.expectOne(LOGIN_URL).flush(response);
    tick();

    // v2: the password is never persisted; it is kept in memory only for a forced change.
    expect(sessionStorage.getItem(StorageKeys.LOGIN_PWD)).toBeNull();
    expect(service.getLoginPassword()).toBeNull();

    stopTokenMonitoring(service);
  }));

  it('login() should store clientId from decoded token', fakeAsync(() => {
    const response: LoginResponse = {
      success: true, status: 200, message: 'OK',
      data: { token: validToken, forcePasswordChange: false, roles: [] }
    };

    service.login('john.doe', 'pass').subscribe();
    httpMock.expectOne(LOGIN_URL).flush(response);
    tick();

    expect(sessionStorage.getItem(StorageKeys.CLIENT_ID)).toBe('client-001');

    stopTokenMonitoring(service);
  }));

  it('login() should store childId from decoded token when present', fakeAsync(() => {
    const response: LoginResponse = {
      success: true, status: 200, message: 'OK',
      data: { token: validToken, forcePasswordChange: false, roles: [] }
    };

    service.login('john.doe', 'pass').subscribe();
    httpMock.expectOne(LOGIN_URL).flush(response);
    tick();

    expect(sessionStorage.getItem(StorageKeys.CHILD_ID)).toBe('child-001');

    stopTokenMonitoring(service);
  }));

  it('login() should throw descriptive error for 401 response', fakeAsync(() => {
    let errorMsg = '';
    service.login('bad', 'creds').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(LOGIN_URL).flush(null, { status: 401, statusText: 'Unauthorized' });
    tick();

    expect(errorMsg).toBe('Invalid username or password.');
  }));

  it('login() should throw connection error for status 0', fakeAsync(() => {
    let errorMsg = '';
    service.login('user', 'pass').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(LOGIN_URL).flush(null, { status: 0, statusText: 'Unknown Error' });
    tick();

    expect(errorMsg).toContain('Unable to connect');
  }));

  it('login() should throw access denied error for 403 response', fakeAsync(() => {
    let errorMsg = '';
    service.login('user', 'pass').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(LOGIN_URL).flush(null, { status: 403, statusText: 'Forbidden' });
    tick();

    expect(errorMsg).toContain('Access denied');
  }));

  it('login() should throw service unavailable error for 404 response', fakeAsync(() => {
    let errorMsg = '';
    service.login('user', 'pass').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(LOGIN_URL).flush(null, { status: 404, statusText: 'Not Found' });
    tick();

    expect(errorMsg).toContain('Service not available');
  }));

  it('login() should throw server error for 5xx response', fakeAsync(() => {
    let errorMsg = '';
    service.login('user', 'pass').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(LOGIN_URL).flush(null, { status: 500, statusText: 'Internal Server Error' });
    tick();

    expect(errorMsg).toContain('Server error');
  }));

  // ─── logout() ────────────────────────────────────────────────────────────────

  it('logout() should clear all session storage keys', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, validToken);
    sessionStorage.setItem(StorageKeys.TEMP_TOKEN, validToken);
    sessionStorage.setItem(StorageKeys.USER_SESSION, '{}');
    sessionStorage.setItem(StorageKeys.FORCE_PASSWORD_CHANGE, 'true');
    sessionStorage.setItem(StorageKeys.CLIENT_ID, 'c1');
    sessionStorage.setItem(StorageKeys.CHILD_ID, 'ch1');
    sessionStorage.setItem(StorageKeys.LOGIN_PWD, 'pw');

    service.logout();

    expect(sessionStorage.getItem(StorageKeys.ACCESS_TOKEN)).toBeNull();
    expect(sessionStorage.getItem(StorageKeys.TEMP_TOKEN)).toBeNull();
    expect(sessionStorage.getItem(StorageKeys.USER_SESSION)).toBeNull();
    expect(sessionStorage.getItem(StorageKeys.FORCE_PASSWORD_CHANGE)).toBeNull();
    expect(sessionStorage.getItem(StorageKeys.CLIENT_ID)).toBeNull();
    expect(sessionStorage.getItem(StorageKeys.CHILD_ID)).toBeNull();
    expect(sessionStorage.getItem(StorageKeys.LOGIN_PWD)).toBeNull();
  });

  it('logout() should navigate to /auth/login', () => {
    service.logout();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('logout() should emit false on authState$', (done) => {
    let count = 0;
    service.authState$.subscribe(state => {
      count++;
      if (count === 2) {
        expect(state).toBeFalse();
        done();
      }
    });
    service.logout();
  });

  // ─── getToken() ──────────────────────────────────────────────────────────────

  it('getToken() should return the stored access token', () => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, 'my-token');
    expect(service.getToken()).toBe('my-token');
  });

  it('getToken() should return null when no token is stored', () => {
    sessionStorage.clear();
    expect(service.getToken()).toBeNull();
  });

  // ─── getUserSession() ────────────────────────────────────────────────────────

  it('getUserSession() should return parsed session when stored', () => {
    seedUserSession();
    const result = service.getUserSession();
    expect(result).not.toBeNull();
    expect(result!.username).toBe('john.doe');
    expect(result!.roles).toEqual(['ROLE_ADMIN']);
  });

  it('getUserSession() should return null when session storage is empty', () => {
    sessionStorage.clear();
    expect(service.getUserSession()).toBeNull();
  });

  it('getUserSession() should return null for malformed JSON in storage', () => {
    sessionStorage.setItem(StorageKeys.USER_SESSION, '{invalid-json}');
    expect(service.getUserSession()).toBeNull();
  });

  // ─── getUsername() ───────────────────────────────────────────────────────────

  it('getUsername() should return username from stored session', () => {
    seedUserSession({ username: 'alice' });
    expect(service.getUsername()).toBe('alice');
  });

  it('getUsername() should return null when no session exists', () => {
    sessionStorage.clear();
    expect(service.getUsername()).toBeNull();
  });

  // ─── getUserRoles() ──────────────────────────────────────────────────────────

  it('getUserRoles() should return roles from the session', () => {
    seedUserSession({ roles: ['ROLE_ADMIN', 'ROLE_STAFF'] });
    expect(service.getUserRoles()).toEqual(['ROLE_ADMIN', 'ROLE_STAFF']);
  });

  it('getUserRoles() should return an empty array when no session exists', () => {
    sessionStorage.clear();
    expect(service.getUserRoles()).toEqual([]);
  });

  // ─── hasRole() ───────────────────────────────────────────────────────────────

  it('hasRole() should return true when user has the specified role', () => {
    seedUserSession({ roles: ['ROLE_ADMIN'] });
    expect(service.hasRole('ROLE_ADMIN')).toBeTrue();
  });

  it('hasRole() should return false when user does not have the specified role', () => {
    seedUserSession({ roles: ['ROLE_USER'] });
    expect(service.hasRole('ROLE_ADMIN')).toBeFalse();
  });

  it('hasRole() should return false when session is empty', () => {
    sessionStorage.clear();
    expect(service.hasRole('ROLE_ADMIN')).toBeFalse();
  });

  // ─── hasAnyRole() ─────────────────────────────────────────────────────────────

  it('hasAnyRole() should return true when user has at least one of the required roles', () => {
    seedUserSession({ roles: ['ROLE_ADMIN'] });
    expect(service.hasAnyRole(['ADMIN'])).toBeTrue();
  });

  it('hasAnyRole() should return false when user has none of the required roles', () => {
    seedUserSession({ roles: ['ROLE_USER'] });
    expect(service.hasAnyRole(['ADMIN', 'MANAGER'])).toBeFalse();
  });

  it('hasAnyRole() should be case-insensitive and strip ROLE_ prefix', () => {
    seedUserSession({ roles: ['ROLE_admin'] });
    expect(service.hasAnyRole(['ROLE_ADMIN'])).toBeTrue();
  });

  it('hasAnyRole() should return false when user session is empty', () => {
    sessionStorage.clear();
    expect(service.hasAnyRole(['ADMIN'])).toBeFalse();
  });

  // ─── isPasswordChangeRequired() ──────────────────────────────────────────────

  it('isPasswordChangeRequired() should return true when flag is set to "true"', () => {
    sessionStorage.setItem(StorageKeys.FORCE_PASSWORD_CHANGE, 'true');
    expect(service.isPasswordChangeRequired()).toBeTrue();
  });

  it('isPasswordChangeRequired() should return false when flag is absent', () => {
    sessionStorage.removeItem(StorageKeys.FORCE_PASSWORD_CHANGE);
    expect(service.isPasswordChangeRequired()).toBeFalse();
  });

  it('isPasswordChangeRequired() should return false for any value other than "true"', () => {
    sessionStorage.setItem(StorageKeys.FORCE_PASSWORD_CHANGE, 'false');
    expect(service.isPasswordChangeRequired()).toBeFalse();
  });

  // ─── clearPasswordChangeFlag() ───────────────────────────────────────────────

  it('clearPasswordChangeFlag() should remove the force change flag', () => {
    sessionStorage.setItem(StorageKeys.FORCE_PASSWORD_CHANGE, 'true');
    service.clearPasswordChangeFlag();
    expect(sessionStorage.getItem(StorageKeys.FORCE_PASSWORD_CHANGE)).toBeNull();
  });

  it('clearPasswordChangeFlag() should update forcePasswordChange to false in the stored session', () => {
    seedUserSession({ forcePasswordChange: true });
    service.clearPasswordChangeFlag();
    const updated = JSON.parse(sessionStorage.getItem(StorageKeys.USER_SESSION)!);
    expect(updated.forcePasswordChange).toBeFalse();
  });

  // ─── getLoginPassword() / clearLoginPassword() ───────────────────────────────

  it('getLoginPassword() should ignore passwords persisted in storage by older builds', () => {
    sessionStorage.setItem(StorageKeys.LOGIN_PWD, 'secret123');
    expect(service.getLoginPassword()).toBeNull();
  });

  it('getLoginPassword() should return null when no password is stored', () => {
    sessionStorage.clear();
    expect(service.getLoginPassword()).toBeNull();
  });

  it('clearLoginPassword() should remove the stored login password', () => {
    sessionStorage.setItem(StorageKeys.LOGIN_PWD, 'secret123');
    service.clearLoginPassword();
    expect(service.getLoginPassword()).toBeNull();
  });

  // ─── clearPasswordFlags() ────────────────────────────────────────────────────

  it('clearPasswordFlags() should remove both force change flag and login password', () => {
    sessionStorage.setItem(StorageKeys.FORCE_PASSWORD_CHANGE, 'true');
    sessionStorage.setItem(StorageKeys.LOGIN_PWD, 'pw');
    service.clearPasswordFlags();
    expect(sessionStorage.getItem(StorageKeys.FORCE_PASSWORD_CHANGE)).toBeNull();
    expect(sessionStorage.getItem(StorageKeys.LOGIN_PWD)).toBeNull();
  });

  // ─── changePassword() ────────────────────────────────────────────────────────

  it('changePassword() should POST to change-password endpoint with correct body', fakeAsync(() => {
    seedUserSession();

    service.changePassword('oldPwd', 'newPwd').subscribe();

    const req = httpMock.expectOne(CHANGE_PWD_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.requestObject.username).toBe('john.doe');
    expect(req.request.body.requestObject.oldPassword).toBe('oldPwd');
    expect(req.request.body.requestObject.newPassword).toBe('newPwd');
    req.flush({ success: true, data: null, message: 'OK', status: 200 });
    tick();
  }));

  it('changePassword() should return an error when user session is missing', fakeAsync(() => {
    sessionStorage.clear();
    let errorMsg = '';
    service.changePassword('old', 'new').subscribe({ error: (e: Error) => errorMsg = e.message });
    tick();

    expect(errorMsg).toContain('User session not found');
    httpMock.expectNone(CHANGE_PWD_URL);
  }));

  it('changePassword() should clear forcePasswordChange flag on success', fakeAsync(() => {
    seedUserSession();
    sessionStorage.setItem(StorageKeys.FORCE_PASSWORD_CHANGE, 'true');

    const successResponse: ChangePasswordResponse = { success: true, data: null, message: 'OK', status: 200 };
    service.changePassword('old', 'new').subscribe();

    const req = httpMock.expectOne(CHANGE_PWD_URL);
    req.flush(successResponse);
    tick();

    expect(sessionStorage.getItem(StorageKeys.FORCE_PASSWORD_CHANGE)).toBeNull();
  }));

  it('changePassword() should return error message for 401 response', fakeAsync(() => {
    seedUserSession();
    let errorMsg = '';
    service.changePassword('wrongOld', 'new123').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(CHANGE_PWD_URL).flush(null, { status: 401, statusText: 'Unauthorized' });
    tick();

    expect(errorMsg).toBe('Invalid current password.');
  }));

  it('changePassword() should return error message for 400 response', fakeAsync(() => {
    seedUserSession();
    let errorMsg = '';
    service.changePassword('old', 'new').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(CHANGE_PWD_URL).flush(
      { message: 'Password too weak' }, { status: 400, statusText: 'Bad Request' }
    );
    tick();

    expect(errorMsg).toContain('Password too weak');
  }));

  it('changePassword() should return server error message for 5xx response', fakeAsync(() => {
    seedUserSession();
    let errorMsg = '';
    service.changePassword('old', 'new').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(CHANGE_PWD_URL).flush(null, { status: 500, statusText: 'Internal Server Error' });
    tick();

    expect(errorMsg).toContain('Server error');
  }));

  it('changePassword() should return connection error for status 0', fakeAsync(() => {
    seedUserSession();
    let errorMsg = '';
    service.changePassword('old', 'new').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(CHANGE_PWD_URL).flush(null, { status: 0, statusText: 'Unknown Error' });
    tick();

    expect(errorMsg).toContain('Unable to connect');
  }));

  // ─── forgotPassword() ────────────────────────────────────────────────────────

  it('forgotPassword() should POST the trimmed username to the forgot-password endpoint', () => {
    service.forgotPassword(' user@example.com ').subscribe();

    const req = httpMock.expectOne(FORGOT_PWD_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ requestObject: { username: 'user@example.com' } });
    req.flush({ success: true, message: '', status: 200, data: null });
  });

  it('login() should error with "Invalid username or password." on HTTP 200 success:false without message', fakeAsync(() => {
    let errorMsg = '';
    service.login('user', 'pass').subscribe({ error: (e: Error) => errorMsg = e.message });
    httpMock.expectOne(LOGIN_URL).flush({ success: false, data: null, message: '', status: 200 });
    tick();
    expect(errorMsg).toBe('Invalid username or password.');
  }));

  it('forgotPassword() should set loading true during request then false after', fakeAsync(() => {
    const states: boolean[] = [];
    service.loading$.subscribe(s => states.push(s));

    service.forgotPassword('user@example.com').subscribe();
    expect(states).toContain(true);

    httpMock.expectOne(FORGOT_PWD_URL).flush({ success: true, message: '', status: 200, data: null });
    tick();

    expect(states[states.length - 1]).toBeFalse();
  }));

  it('forgotPassword() should throw error with server message on failure', fakeAsync(() => {
    let errorMsg = '';
    service.forgotPassword('user@example.com').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(FORGOT_PWD_URL).flush(
      { message: 'Email not found' }, { status: 404, statusText: 'Not Found' }
    );
    tick();

    expect(errorMsg).toContain('Email not found');
  }));

  it('forgotPassword() should report a friendly message on 429', fakeAsync(() => {
    let errorMsg = '';
    service.forgotPassword('user@example.com').subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(FORGOT_PWD_URL).flush(null, { status: 429, statusText: 'Too Many Requests' });
    tick();

    expect(errorMsg).toBe('Too many requests. Please wait a few minutes and try again.');
  }));

  // ─── resetPassword() ─────────────────────────────────────────────────────────

  it('resetPassword() should POST to change-password with the temp password as oldPassword', () => {
    const payload = { username: ' user@example.com ', tempPassword: 't', newPassword: 'n' };
    service.resetPassword(payload).subscribe();

    const req = httpMock.expectOne(CHANGE_PWD_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      requestObject: { username: 'user@example.com', oldPassword: 't', newPassword: 'n' }
    });
    req.flush({ success: true, message: '', status: 200, data: null });
  });

  it('resetPassword() should set loading true during request then false after', fakeAsync(() => {
    const states: boolean[] = [];
    service.loading$.subscribe(s => states.push(s));

    service.resetPassword({ username: 'u', tempPassword: 't', newPassword: 'n' }).subscribe();
    expect(states).toContain(true);

    httpMock.expectOne(CHANGE_PWD_URL).flush({ success: true, message: '', status: 200, data: null });
    tick();

    expect(states[states.length - 1]).toBeFalse();
  }));

  it('resetPassword() should throw error with server message on 400 failure', fakeAsync(() => {
    let errorMsg = '';
    service.resetPassword({ username: 'u', tempPassword: 't', newPassword: 'n' })
      .subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(CHANGE_PWD_URL).flush(
      { message: 'Reset failed' }, { status: 400, statusText: 'Bad Request' }
    );
    tick();

    expect(errorMsg).toContain('Reset failed');
  }));

  it('resetPassword() should throw when the response is not successful', fakeAsync(() => {
    let errorMsg = '';
    service.resetPassword({ username: 'u', tempPassword: 't', newPassword: 'n' })
      .subscribe({ error: (e: Error) => errorMsg = e.message });

    httpMock.expectOne(CHANGE_PWD_URL).flush({ success: false, message: 'Temp password expired', status: 400, data: null });
    tick();

    expect(errorMsg).toBe('Temp password expired');
  }));

  // ─── Token monitoring: auto-logout on expiry ─────────────────────────────────

  it('should auto-logout when the token expiry delay elapses', fakeAsync(() => {
    const soonToken = buildJwt({
      sub: 'auto-logout-user',
      roles: [],
      clientId: 'c1',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 1
    });

    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, soonToken);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule, MatDialogModule],
      providers: [LoginService, { provide: ServerNoticeService, useValue: jasmine.createSpyObj('ServerNoticeService', ['warn']) }]
    });
    const freshService = TestBed.inject(LoginService);
    const freshRouter = TestBed.inject(Router);
    spyOn(freshRouter, 'navigate').and.stub();
    const freshHttpMock = TestBed.inject(HttpTestingController);

    tick(1500);

    expect(freshRouter.navigate).toHaveBeenCalledWith(['/auth/login']);
    freshHttpMock.verify();
  }));

  it('should immediately logout when stored token is already expired at service init', fakeAsync(() => {
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, expiredToken);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule, MatDialogModule],
      providers: [LoginService]
    });
    const freshRouter = TestBed.inject(Router);
    spyOn(freshRouter, 'navigate').and.stub();
    const freshHttpMock = TestBed.inject(HttpTestingController);
    TestBed.inject(LoginService);

    tick();

    expect(freshRouter.navigate).toHaveBeenCalledWith(['/auth/login']);
    freshHttpMock.verify();
  }));

  it('stores no session and does not fail when a two-factor code is still needed', () => {
    let needsCode: boolean | undefined;
    service.login('a@b.com', 'secret').subscribe(r => needsCode = r.data.mfaRequired);
    httpMock.expectOne(LOGIN_URL).flush({ success: true, status: 200, message: '', data: { mfaRequired: true } });
    expect(needsCode).toBeTrue();
    expect(sessionStorage.getItem(StorageKeys.ACCESS_TOKEN)).toBeNull();
  });
});
