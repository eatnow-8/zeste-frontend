import { TestBed } from '@angular/core/testing';
import { CanActivateFn, Router } from '@angular/router';
import { authGuard, loginGuard, passwordChangeGuard } from './auth.guard';
import { LoginService } from './login.service';

describe('authGuard', () => {
  let routerSpy: jasmine.SpyObj<Router>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;

  const executeGuard: CanActivateFn = (...guardParameters) =>
    TestBed.runInInjectionContext(() => authGuard(...guardParameters));

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'isUserLoggedIn', 'isPasswordChangeRequired', 'getUserSession', 'logout'
    ]);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });
  });

  it('authGuard should be truthy', () => {
    expect(executeGuard).toBeTruthy();
  });

  it('authGuard should return true when user is logged in and no password change required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({ url: '/core/dashboard' } as any, { url: '/core/dashboard' } as any)
    );

    expect(result).toBeTrue();
  });

  it('authGuard should redirect to /auth/login when user is not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/core/dashboard' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('authGuard should redirect to change-password when password change is required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/core/dashboard' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/change-password']);
  });

  it('authGuard should allow access to change-password when password change is required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeTrue();
  });
});

describe('loginGuard', () => {
  let routerSpy: jasmine.SpyObj<Router>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'isUserLoggedIn', 'isPasswordChangeRequired'
    ]);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });
  });

  it('should return true when user is not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/login' } as any)
    );

    expect(result).toBeTrue();
  });

  it('should redirect to dashboard when already logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/login' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  it('should redirect to change-password when logged in with required password change', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      loginGuard({} as any, { url: '/auth/login' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/change-password']);
  });
});

describe('passwordChangeGuard', () => {
  let routerSpy: jasmine.SpyObj<Router>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'isUserLoggedIn', 'isPasswordChangeRequired'
    ]);

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });
  });

  it('should return true when logged in and password change required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeTrue();
  });

  it('should redirect to login when not logged in', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should redirect to dashboard when password change not required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      passwordChangeGuard({} as any, { url: '/auth/change-password' } as any)
    );

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });
});
