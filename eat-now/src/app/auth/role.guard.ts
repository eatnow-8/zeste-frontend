import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { LoginService } from './login.service';
import { MatSnackBar } from '@angular/material/snack-bar';

/**
 * Role / permission guard.
 *
 * Route data:
 *  - `permissions: ['BILLING', 'INVENTORY:VIEW', ...]` — pass if the user holds ANY of them
 *    (a bare module matches any action). Works for custom roles created by the owner.
 *  - `roles: ['TENANT', ...]` — pass if the user has ANY of these roles.
 * When both are given, either one is enough. With neither, the route is open to any logged-in user.
 */
export const roleGuard: CanActivateFn = (route, state) => {
    const router = inject(Router);
    const loginService = inject(LoginService);
    const snackBar = inject(MatSnackBar);

    // 1. Ensure user is logged in first
    if (!loginService.isUserLoggedIn()) {
        router.navigate(['/auth/login']);
        return false;
    }

    // 2. Get required roles / permissions from route data
    const requiredRoles = (route.data['roles'] as string[] | undefined) || [];
    const requiredPermissions = (route.data['permissions'] as string[] | undefined) || [];

    // A resident also holds self-service permissions (BILLING, COMPLAINTS...) that staff pages share, so a
    // resident-only user may open only routes that name TENANT, plus these staff pages that have no guard data.
    const rolesOnly = loginService.getUserRoles().map(r => r.replace('ROLE_', '').toUpperCase());
    const residentOnly = rolesOnly.length > 0 && rolesOnly.every(r => r === 'TENANT');
    const unguardedStaffPages = /^\/core\/(dashboard|outlet-onboarding|outlet-getAll|category|menu|menu-list|hostel-details)(\/|\?|$)/;
    if (residentOnly && (unguardedStaffPages.test(state.url) || (requiredRoles.length + requiredPermissions.length > 0 && !requiredRoles.map(r => r.toUpperCase()).includes('TENANT')))) {
        router.navigate([loginService.homeRoute()]);
        return false;
    }

    // 3. If nothing is required, allow access
    if (requiredRoles.length === 0 && requiredPermissions.length === 0) {
        return true;
    }

    // 4. Allow if the user has ANY required role or ANY required permission
    if (requiredRoles.length > 0 && loginService.hasAnyRole(requiredRoles)) {
        return true;
    }
    if (requiredPermissions.some(p => {
        const [module, action] = p.split(':');
        return loginService.hasPermission(module, action);
    })) {
        return true;
    }

    snackBar.open('Access Denied: You do not have permission to view this page.', 'Close', {
        duration: 5000,
        panelClass: ['error-snackbar']
    });

    // Redirect to dashboard or error page
    // Check if we are already safely on the dashboard to avoid loop
    const home = loginService.homeRoute();
    if (state.url !== home) {
        router.navigate([home]);
    }

    return false;
};
