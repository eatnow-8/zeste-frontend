import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController
} from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Router } from '@angular/router';

import { LoginService } from './login.service';
import { environment } from '../../environments/environment';
import { LoginResponse } from './models/auth.models';

// ─── JWT helpers ─────────────────────────────────────────────────────────────

/** Builds a minimal, base64-encoded JWT with the supplied payload. */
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

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('LoginService', () => {
  let service: LoginService;
  let httpMock: HttpTestingController;
  let router: Router;

  const LOGIN_URL = `${environment.uamApiBaseUrl}/auth/login`;
  const CHANGE_PWD_URL = `${environment.uamApiBaseUrl}/auth/change-password`;

  /** A valid JWT that expires far in the future. */
  const validToken = buildJwt({
    sub: 'john.doe',
    roles: ['ROLE_ADMIN', 'ROLE_USER'],
    clientId: 'client-001',
    iat: Math.floor(Date.now() / 1000),
    exp: futureExp()
  });

  /** A JWT that has already expired. */
  const expiredToken = buildJwt({
    sub: 'jane.doe',
    roles: ['ROLE_USER'],
    clientId: 'client-002',
    iat: pastExp(7200),
    exp: pastExp()
  });

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule],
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

  // ─── Creation ───────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── isUserLoggedIn ──────────────────────────────────────────────────────────

  it('isUserLoggedIn should return false when no token is stored', () => {
    sessionStorage.clear();
    expect(service.isUserLoggedIn()).toBeFalse();
  });

  it('isUserLoggedIn should return true when a valid (non-expired) token is stored', () => {
    sessionStorage.setItem('zeste_access_token', validToken);
    expect(service.isUserLoggedIn()).toBeTrue();
  });

  it('isUserLoggedIn should return false when the stored token is expired', () => {
    sessionStorage.setItem('zeste_access_token', expiredToken);
    expect(service.isUserLoggedIn()).toBeFalse();
  });

  it('isUserLoggedIn should return true when only the temp token is valid', () => {
    // Main token absent; temp token present and valid
    sessionStorage.setItem('zeste_temp_token', validToken);
    expect(service.isUserLoggedIn()).toBeTrue();
  });

  // ─── authState$ ──────────────────────────────────────────────────────────────

  it('authState$ should emit the current logged-in status on subscribe', (done) => {
    sessionStorage.setItem('zeste_access_token', validToken);

    // Re-create service so constructor picks up the token
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule],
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
    sessionStorage.setItem('zeste_access_token', validToken);

    let emitCount = 0;
    service.authState$.subscribe(state => {
      emitCount++;
      if (emitCount === 2) {
        // Second emission is from logout()
        expect(state).toBeFalse();
        done();
      }
    });

    service.logout();
  });

  // ─── login() ─────────────────────────────────────────────────────────────────

  it('login() should POST credentials to the auth/login endpoint', () => {
    service.login('user', 'pass').subscribe();

    const req = httpMock.expectOne(LOGIN_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.requestObject.username).toBe('user');
    expect(req.request.body.requestObject.password).toBe('pass');
    req.flush({ success: false, data: null, message: '', status: 401 });
  });

  it('login() should store token and user session on successful response', fakeAsync(() => {
    const response: LoginResponse = {
      success: true,
      status: 200,
      message: 'OK',
      data: {
        token: validToken,
        forcePasswordChange: false,
        roles: ['ROLE_ADMIN']
      }
    };

    service.login('john.doe', 'secret').subscribe();

    const req = httpMock.expectOne(LOGIN_URL);
    req.flush(response);
    tick();

    expect(sessionStorage.getItem('zeste_access_token')).toBe(validToken);
    expect(sessionStorage.getItem('zeste_user_session')).not.toBeNull();
  }));

  it('login() should set forcePasswordChange flag when server requires it', fakeAsync(() => {
    const response: LoginResponse = {
      success: true,
      status: 200,
      message: 'OK',
      data: {
        token: validToken,
        forcePasswordChange: true,
        roles: []
      }
    };

    service.login('john.doe', 'temp123').subscribe();

    const req = httpMock.expectOne(LOGIN_URL);
    req.flush(response);
    tick();

    expect(sessionStorage.getItem('zeste_force_pwd_change')).toBe('true');
  }));

  it('login() should throw a descriptive error for 401 response', fakeAsync(() => {
    let errorMessage = '';
    service.login('bad', 'creds').subscribe({
      error: (err: Error) => (errorMessage = err.message)
    });

    const req = httpMock.expectOne(LOGIN_URL);
    req.flush(null, { status: 401, statusText: 'Unauthorized' });
    tick();

    expect(errorMessage).toBe('Invalid username or password.');
  }));

  it('login() should throw a connection error for status 0', fakeAsync(() => {
    let errorMessage = '';
    service.login('user', 'pass').subscribe({
      error: (err: Error) => (errorMessage = err.message)
    });

    const req = httpMock.expectOne(LOGIN_URL);
    req.flush(null, { status: 0, statusText: 'Unknown Error' });
    tick();

    expect(errorMessage).toContain('Unable to connect');
  }));

  it('login() should emit loading$ as true during request and false after', fakeAsync(() => {
    const loadingStates: boolean[] = [];
    service.loading$.subscribe(s => loadingStates.push(s));

    service.login('user', 'pass').subscribe({ error: () => {} });
    expect(loadingStates).toContain(true);

    const req = httpMock.expectOne(LOGIN_URL);
    req.flush({ success: false, data: null, message: 'err', status: 500 },
      { status: 500, statusText: 'Server Error' });
    tick();

    const last = loadingStates[loadingStates.length - 1];
    expect(last).toBeFalse();
  }));

  // ─── logout() ────────────────────────────────────────────────────────────────

  it('logout() should clear all session storage keys', () => {
    sessionStorage.setItem('zeste_access_token', validToken);
    sessionStorage.setItem('zeste_temp_token', validToken);
    sessionStorage.setItem('zeste_user_session', '{}');
    sessionStorage.setItem('zeste_force_pwd_change', 'true');
    sessionStorage.setItem('zeste_client_id', 'c1');
    sessionStorage.setItem('zeste_child_id', 'ch1');
    sessionStorage.setItem('zeste_login_pwd', 'pw');

    service.logout();

    expect(sessionStorage.getItem('zeste_access_token')).toBeNull();
    expect(sessionStorage.getItem('zeste_temp_token')).toBeNull();
    expect(sessionStorage.getItem('zeste_user_session')).toBeNull();
    expect(sessionStorage.getItem('zeste_force_pwd_change')).toBeNull();
    expect(sessionStorage.getItem('zeste_client_id')).toBeNull();
    expect(sessionStorage.getItem('zeste_child_id')).toBeNull();
    expect(sessionStorage.getItem('zeste_login_pwd')).toBeNull();
  });

  it('logout() should navigate to /auth/login', () => {
    service.logout();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  // ─── hasAnyRole() ─────────────────────────────────────────────────────────────

  it('hasAnyRole() should return true when user has one of the required roles', () => {
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'john.doe', token: validToken, roles: ['ROLE_ADMIN'], clientId: 'c1',
      issuedAt: new Date(), expiresAt: new Date(), forcePasswordChange: false
    }));

    expect(service.hasAnyRole(['ADMIN'])).toBeTrue();
  });

  it('hasAnyRole() should return false when user has none of the required roles', () => {
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'john.doe', token: validToken, roles: ['ROLE_USER'], clientId: 'c1',
      issuedAt: new Date(), expiresAt: new Date(), forcePasswordChange: false
    }));

    expect(service.hasAnyRole(['ADMIN', 'MANAGER'])).toBeFalse();
  });

  it('hasAnyRole() should be case-insensitive and strip ROLE_ prefix', () => {
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'john.doe', token: validToken, roles: ['ROLE_admin'], clientId: 'c1',
      issuedAt: new Date(), expiresAt: new Date(), forcePasswordChange: false
    }));

    expect(service.hasAnyRole(['ROLE_ADMIN'])).toBeTrue();
  });

  // ─── getToken() ──────────────────────────────────────────────────────────────

  it('getToken() should return the stored access token', () => {
    sessionStorage.setItem('zeste_access_token', 'my-stored-token');
    expect(service.getToken()).toBe('my-stored-token');
  });

  it('getToken() should return null when no token is stored', () => {
    sessionStorage.clear();
    expect(service.getToken()).toBeNull();
  });

  // ─── getUserSession() ────────────────────────────────────────────────────────

  it('getUserSession() should return parsed session object when stored', () => {
    const session = {
      username: 'john.doe', token: validToken, roles: ['ROLE_ADMIN'],
      clientId: 'c1', issuedAt: new Date().toISOString(),
      expiresAt: new Date().toISOString(), forcePasswordChange: false
    };
    sessionStorage.setItem('zeste_user_session', JSON.stringify(session));

    const result = service.getUserSession();
    expect(result).not.toBeNull();
    expect(result!.username).toBe('john.doe');
  });

  it('getUserSession() should return null when session storage is empty', () => {
    sessionStorage.clear();
    expect(service.getUserSession()).toBeNull();
  });

  // ─── isPasswordChangeRequired() ──────────────────────────────────────────────

  it('isPasswordChangeRequired() should return true when flag is set', () => {
    sessionStorage.setItem('zeste_force_pwd_change', 'true');
    expect(service.isPasswordChangeRequired()).toBeTrue();
  });

  it('isPasswordChangeRequired() should return false when flag is absent', () => {
    sessionStorage.removeItem('zeste_force_pwd_change');
    expect(service.isPasswordChangeRequired()).toBeFalse();
  });

  // ─── clearPasswordChangeFlag() ───────────────────────────────────────────────

  it('clearPasswordChangeFlag() should remove the force change flag', () => {
    sessionStorage.setItem('zeste_force_pwd_change', 'true');
    service.clearPasswordChangeFlag();
    expect(sessionStorage.getItem('zeste_force_pwd_change')).toBeNull();
  });

  // ─── changePassword() ────────────────────────────────────────────────────────

  it('changePassword() should POST to change-password endpoint with correct body', fakeAsync(() => {
    // Seed a user session so getUsername() works
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'john.doe', token: validToken, roles: [], clientId: 'c1',
      issuedAt: new Date().toISOString(), expiresAt: new Date().toISOString(),
      forcePasswordChange: false
    }));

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
    let errorMessage = '';

    service.changePassword('old', 'new').subscribe({
      error: (err: Error) => (errorMessage = err.message)
    });
    tick();

    expect(errorMessage).toContain('User session not found');
    httpMock.expectNone(CHANGE_PWD_URL);
  }));

  it('changePassword() should return error message for 401 response', fakeAsync(() => {
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'john.doe', token: validToken, roles: [], clientId: 'c1',
      issuedAt: new Date().toISOString(), expiresAt: new Date().toISOString(),
      forcePasswordChange: false
    }));

    let errorMessage = '';
    service.changePassword('wrongOld', 'new123').subscribe({
      error: (err: Error) => (errorMessage = err.message)
    });

    const req = httpMock.expectOne(CHANGE_PWD_URL);
    req.flush(null, { status: 401, statusText: 'Unauthorized' });
    tick();

    expect(errorMessage).toBe('Invalid current password.');
  }));

  // ─── getUsername() ───────────────────────────────────────────────────────────

  it('getUsername() should return username from stored session', () => {
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'alice', token: '', roles: [], clientId: '',
      issuedAt: '', expiresAt: '', forcePasswordChange: false
    }));
    expect(service.getUsername()).toBe('alice');
  });

  it('getUsername() should return null when no session exists', () => {
    sessionStorage.clear();
    expect(service.getUsername()).toBeNull();
  });

  // ─── getUserRoles() ──────────────────────────────────────────────────────────

  it('getUserRoles() should return roles from the session', () => {
    sessionStorage.setItem('zeste_user_session', JSON.stringify({
      username: 'u', token: '', roles: ['ROLE_ADMIN', 'ROLE_STAFF'],
      clientId: '', issuedAt: '', expiresAt: '', forcePasswordChange: false
    }));
    expect(service.getUserRoles()).toEqual(['ROLE_ADMIN', 'ROLE_STAFF']);
  });

  it('getUserRoles() should return an empty array when no session exists', () => {
    sessionStorage.clear();
    expect(service.getUserRoles()).toEqual([]);
  });

  // ─── getLoginPassword() / clearLoginPassword() ───────────────────────────────

  it('getLoginPassword() should return the stored login password', () => {
    sessionStorage.setItem('zeste_login_pwd', 'secret123');
    expect(service.getLoginPassword()).toBe('secret123');
  });

  it('clearLoginPassword() should remove the stored login password', () => {
    sessionStorage.setItem('zeste_login_pwd', 'secret123');
    service.clearLoginPassword();
    expect(service.getLoginPassword()).toBeNull();
  });

  // ─── Token monitoring: auto-logout on expiry ─────────────────────────────────

  it('should auto-logout when the token expiry delay elapses', fakeAsync(() => {
    // Build a token expiring in exactly 1 second
    const soonToken = buildJwt({
      sub: 'auto-logout-user',
      roles: [],
      clientId: 'c1',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 1
    });

    sessionStorage.setItem('zeste_access_token', soonToken);

    // Re-create service to trigger startTokenMonitoring() with the new token
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule],
      providers: [LoginService]
    });
    const freshService = TestBed.inject(LoginService);
    const freshRouter = TestBed.inject(Router);
    spyOn(freshRouter, 'navigate').and.stub();
    const freshHttpMock = TestBed.inject(HttpTestingController);

    // Advance time past the 1 s expiry
    tick(1500);

    expect(freshRouter.navigate).toHaveBeenCalledWith(['/auth/login']);
    freshHttpMock.verify();
  }));
});
