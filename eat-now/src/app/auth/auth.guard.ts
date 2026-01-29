import { CanActivateFn, Router } from '@angular/router';
import { LoginService } from './login.service';
import { inject } from '@angular/core';

/**
 * Auth Guard
 * Protects routes that require authentication
 * Redirects to login if not authenticated
 * Redirects to change-password if password change is required
 */
export const authGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const loginService = inject(LoginService);

  // Check if user is logged in
  if (!loginService.isUserLoggedIn()) {
    // Not authenticated - redirect to login
    router.navigate(['/auth/login']);
    return false;
  }

  // Check if password change is required
  if (loginService.isPasswordChangeRequired()) {
    // Only allow access to change-password route
    if (state.url !== '/auth/change-password') {
      router.navigate(['/auth/change-password']);
      return false;
    }
  }

  return true;
};

/**
 * Login Guard
 * Prevents authenticated users from accessing login page
 * Redirects to main application if already logged in
 */
export const loginGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const loginService = inject(LoginService);

  // If user is already logged in
  if (loginService.isUserLoggedIn()) {
    // If password change is required, allow access to change-password
    if (loginService.isPasswordChangeRequired()) {
      if (state.url !== '/auth/change-password') {
        router.navigate(['/auth/change-password']);
        return false;
      }
      return true;
    }

    // Otherwise redirect to main application
    router.navigate(['/core/outlet-onboarding']);
    return false;
  }

  return true;
};

/**
 * Password Change Guard
 * Ensures only users who need password change can access the change-password route
 */
export const passwordChangeGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const loginService = inject(LoginService);

  // User must be logged in
  if (!loginService.isUserLoggedIn()) {
    router.navigate(['/auth/login']);
    return false;
  }

  // User must require password change
  if (!loginService.isPasswordChangeRequired()) {
    // Password change not required - redirect to main app
    router.navigate(['/core/outlet-onboarding']);
    return false;
  }

  return true;
};
