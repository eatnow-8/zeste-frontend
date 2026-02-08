import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { LoginService } from './login.service';
import { MatSnackBar } from '@angular/material/snack-bar';

/**
 * Role Guard
 * Protects routes based on user roles
 * Requires `data: { roles: ['ROLE_NAME', ...] }` in route definition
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

    // 2. Get required roles from route data
    const requiredRoles = route.data['roles'] as Array<string>;

    // 3. If no specific roles required, allow access
    if (!requiredRoles || requiredRoles.length === 0) {
        return true;
    }

    // 4. Check if user has ANY of the required roles
    if (loginService.hasAnyRole(requiredRoles)) {
        return true;
    }

    console.warn(`Access denied to ${state.url}. Required roles: ${requiredRoles.join(', ')}`);
    console.warn(`User roles: ${loginService.getUserRoles().join(', ')}`);

    snackBar.open('Access Denied: You do not have permission to view this page.', 'Close', {
        duration: 5000,
        panelClass: ['error-snackbar']
    });

    // Redirect to dashboard or error page
    // Check if we are already safely on the dashboard to avoid loop
    if (state.url !== '/core/dashboard') {
        router.navigate(['/core/dashboard']);
    }

    return false;
};
