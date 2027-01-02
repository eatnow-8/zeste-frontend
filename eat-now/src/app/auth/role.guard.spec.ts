import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { LoginService } from './login.service';
import { roleGuard } from './role.guard';

describe('roleGuard on the dashboard', () => {
  it('sends a tenant home', () => {
    const router = jasmine.createSpyObj('Router', ['navigate']);
    TestBed.configureTestingModule({ providers: [
      { provide: Router, useValue: router },
      { provide: MatSnackBar, useValue: {} },
      { provide: LoginService, useValue: { isUserLoggedIn: () => true, getUserRoles: () => ['ROLE_TENANT'], homeRoute: () => '/core/tenant/home' } }
    ] });
    const allowed = TestBed.runInInjectionContext(() => roleGuard(
      { data: {} } as unknown as ActivatedRouteSnapshot, { url: '/core/dashboard' } as RouterStateSnapshot));
    expect(allowed).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/core/tenant/home']);
  });
});
