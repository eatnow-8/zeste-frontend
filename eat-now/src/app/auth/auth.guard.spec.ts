import { TestBed } from '@angular/core/testing';
import { CanActivateFn, Router } from '@angular/router';
import { authGuard, loginGuard, passwordChangeGuard } from './auth.guard';
import { LoginService } from './login.service';

// ─── authGuard ────────────────────────────────────────────────────────────────

describe('authGuard', () => {
  let routerSpy: jasmine.SpyObj<Router>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;

  const runGuard: CanActivateFn = (...args) =>
    TestBed.runInInjectionContext(() => authGuard(...args));

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'isUserLoggedIn',
      'isPasswordChangeRequired'
    ]);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });
  });

  it('should be defined', () => {
    expect(runGuard).toBeTruthy();
  });

  // ─── Authenticated, no password change required ───────────────────────────────

  it('should return true when user is logged in and no password change is required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/core/dashboard' } as any)
    );

    expect(result).toBeTrue();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  // ─── Not authenticated ────────────────────────────────────────────────────────

  it('should return false and redirect to /auth/login when user is not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/core/dashboard' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should not check password change requirement when user is not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/core/dashboard' } as any)
    );

    expect(loginServiceSpy.isPasswordChangeRequired).not.toHaveBeenCalled();
  });

  // ─── Password change required, accessing non-change-password route ────────────

  it('should return false and redirect to /auth/change-password when password change is required and route is not change-password', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/core/dashboard' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/change-password']);
  });

  it('should redirect to /auth/change-password for any protected route when password change is required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/core/complaints' } as any)
    );

    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/change-password']);
  });

  // ─── Password change required, accessing change-password route ────────────────

  it('should return true when password change is required and accessing /auth/change-password', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeTrue();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });
});

// ─── loginGuard ───────────────────────────────────────────────────────────────

describe('loginGuard', () => {
  let routerSpy: jasmine.SpyObj<Router>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;

  const runGuard: CanActivateFn = (...args) =>
    TestBed.runInInjectionContext(() => loginGuard(...args));

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'isUserLoggedIn',
      'isPasswordChangeRequired'
    ]);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });
  });

  it('should be defined', () => {
    expect(runGuard).toBeTruthy();
  });

  // ─── Not logged in ────────────────────────────────────────────────────────────

  it('should return true when user is not logged in (allow access to login page)', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/login' } as any)
    );

    expect(result).toBeTrue();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('should not check password change requirement when user is not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/login' } as any)
    );

    expect(loginServiceSpy.isPasswordChangeRequired).not.toHaveBeenCalled();
  });

  // ─── Already logged in, no password change ────────────────────────────────────

  it('should redirect to /core/dashboard and return false when user is already logged in without password change requirement', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/login' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  // ─── Already logged in, password change required ──────────────────────────────

  it('should redirect to /auth/change-password when logged in and password change is required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/login' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/change-password']);
  });

  it('should return true when logged in, password change required, and already on /auth/change-password', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeTrue();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });
});

// ─── passwordChangeGuard ──────────────────────────────────────────────────────

describe('passwordChangeGuard', () => {
  let routerSpy: jasmine.SpyObj<Router>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;

  const runGuard: CanActivateFn = (...args) =>
    TestBed.runInInjectionContext(() => passwordChangeGuard(...args));

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'isUserLoggedIn',
      'isPasswordChangeRequired'
    ]);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });
  });

  it('should be defined', () => {
    expect(runGuard).toBeTruthy();
  });

  // ─── Logged in and password change required ───────────────────────────────────

  it('should return true when user is logged in and password change is required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeTrue();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  // ─── Not logged in ────────────────────────────────────────────────────────────

  it('should return false and redirect to /auth/login when user is not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should not check password change requirement when user is not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(loginServiceSpy.isPasswordChangeRequired).not.toHaveBeenCalled();
  });

  // ─── Logged in but password change NOT required ────────────────────────────────

  it('should return false and redirect to /core/dashboard when password change is not required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  it('should not navigate to login when user is logged in but password change is not required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);

    TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(routerSpy.navigate).not.toHaveBeenCalledWith(['/auth/login']);
  });
});
