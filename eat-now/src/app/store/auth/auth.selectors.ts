import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AuthState } from './auth.reducer';

// ─── Feature Selector ─────────────────────────────────────────────────────────

export const selectAuthState = createFeatureSelector<AuthState>('auth');

// ─── Session ──────────────────────────────────────────────────────────────────

export const selectSession = createSelector(
  selectAuthState,
  state => state.session
);

export const selectIsAuthenticated = createSelector(
  selectAuthState,
  state => state.isAuthenticated
);

export const selectIsLoading = createSelector(
  selectAuthState,
  state => state.isLoading
);

export const selectAuthError = createSelector(
  selectAuthState,
  state => state.error
);

export const selectIsPasswordChangeRequired = createSelector(
  selectAuthState,
  state => state.isPasswordChangeRequired
);

// ─── User Info ────────────────────────────────────────────────────────────────

export const selectUsername = createSelector(
  selectSession,
  session => session?.username ?? ''
);

export const selectUserRoles = createSelector(
  selectSession,
  session => session?.roles ?? []
);

export const selectClientId = createSelector(
  selectSession,
  session => session?.clientId ?? ''
);

export const selectChildId = createSelector(
  selectSession,
  session => session?.childId ?? null
);

export const selectToken = createSelector(
  selectSession,
  session => session?.token ?? null
);

export const selectSessionExpiry = createSelector(
  selectSession,
  session => session?.expiresAt ?? null
);

// ─── Derived / Computed ───────────────────────────────────────────────────────

export const selectIsSuperAdmin = createSelector(
  selectUserRoles,
  roles => roles.some(role => role.replace('ROLE_', '').toUpperCase() === 'SUPER_ADMIN')
);

export const selectHasRole = (role: string) =>
  createSelector(selectUserRoles, roles => {
    const normalized = roles.map(r => r.replace('ROLE_', '').toUpperCase());
    return normalized.includes(role.replace('ROLE_', '').toUpperCase());
  });
