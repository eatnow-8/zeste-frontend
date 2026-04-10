import { createReducer, on } from '@ngrx/store';
import { UserSession } from '../../auth/models/auth.models';
import * as AuthActions from './auth.actions';

export interface AuthState {
  session: UserSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  isPasswordChangeRequired: boolean;
}

export const initialAuthState: AuthState = {
  session: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  isPasswordChangeRequired: false
};

export const authReducer = createReducer(
  initialAuthState,

  // ─── Login ──────────────────────────────────────────────────────────────────
  on(AuthActions.login, state => ({
    ...state,
    isLoading: true,
    error: null
  })),

  on(AuthActions.loginSuccess, (state, { session }) => ({
    ...state,
    session,
    isAuthenticated: true,
    isLoading: false,
    error: null,
    isPasswordChangeRequired: session.forcePasswordChange
  })),

  on(AuthActions.loginFailure, (state, { error }) => ({
    ...state,
    session: null,
    isAuthenticated: false,
    isLoading: false,
    error
  })),

  // ─── Logout ─────────────────────────────────────────────────────────────────
  on(AuthActions.logout, AuthActions.logoutSuccess, AuthActions.sessionExpired, () => ({
    ...initialAuthState
  })),

  // ─── Session Restore ─────────────────────────────────────────────────────────
  on(AuthActions.restoreSession, state => ({
    ...state,
    isLoading: true
  })),

  on(AuthActions.restoreSessionSuccess, (state, { session }) => ({
    ...state,
    session,
    isAuthenticated: true,
    isLoading: false,
    error: null,
    isPasswordChangeRequired: session.forcePasswordChange
  })),

  on(AuthActions.restoreSessionFailure, state => ({
    ...state,
    session: null,
    isAuthenticated: false,
    isLoading: false
  })),

  // ─── Session Update ──────────────────────────────────────────────────────────
  on(AuthActions.updateSession, (state, { partialSession }) => ({
    ...state,
    session: state.session ? { ...state.session, ...partialSession } : null
  })),

  on(AuthActions.clearSession, () => ({
    ...initialAuthState
  })),

  // ─── Password ────────────────────────────────────────────────────────────────
  on(AuthActions.changePassword, state => ({
    ...state,
    isLoading: true,
    error: null
  })),

  on(AuthActions.changePasswordSuccess, state => ({
    ...state,
    isLoading: false,
    error: null,
    isPasswordChangeRequired: false,
    session: state.session ? { ...state.session, forcePasswordChange: false } : null
  })),

  on(AuthActions.changePasswordFailure, (state, { error }) => ({
    ...state,
    isLoading: false,
    error
  })),

  on(AuthActions.clearPasswordChangeFlag, state => ({
    ...state,
    isPasswordChangeRequired: false,
    session: state.session ? { ...state.session, forcePasswordChange: false } : null
  }))
);
