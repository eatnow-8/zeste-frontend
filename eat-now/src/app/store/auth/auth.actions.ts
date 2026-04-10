import { createAction, props } from '@ngrx/store';
import { UserSession } from '../../auth/models/auth.models';

// ─── Login Actions ────────────────────────────────────────────────────────────

export const login = createAction(
  '[Auth] Login',
  props<{ username: string; password: string }>()
);

export const loginSuccess = createAction(
  '[Auth] Login Success',
  props<{ session: UserSession }>()
);

export const loginFailure = createAction(
  '[Auth] Login Failure',
  props<{ error: string }>()
);

// ─── Logout Actions ───────────────────────────────────────────────────────────

export const logout = createAction('[Auth] Logout');

export const logoutSuccess = createAction('[Auth] Logout Success');

// ─── Session Actions ──────────────────────────────────────────────────────────

export const restoreSession = createAction('[Auth] Restore Session');

export const restoreSessionSuccess = createAction(
  '[Auth] Restore Session Success',
  props<{ session: UserSession }>()
);

export const restoreSessionFailure = createAction(
  '[Auth] Restore Session Failure'
);

export const updateSession = createAction(
  '[Auth] Update Session',
  props<{ partialSession: Partial<UserSession> }>()
);

export const clearSession = createAction('[Auth] Clear Session');

// ─── Password Actions ─────────────────────────────────────────────────────────

export const changePassword = createAction(
  '[Auth] Change Password',
  props<{ oldPassword: string; newPassword: string }>()
);

export const changePasswordSuccess = createAction(
  '[Auth] Change Password Success'
);

export const changePasswordFailure = createAction(
  '[Auth] Change Password Failure',
  props<{ error: string }>()
);

export const clearPasswordChangeFlag = createAction(
  '[Auth] Clear Password Change Flag'
);

// ─── Token Expiry ─────────────────────────────────────────────────────────────

export const sessionExpired = createAction('[Auth] Session Expired');
