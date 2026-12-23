import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { EMPTY, of } from 'rxjs';
import { catchError, exhaustMap, map, tap } from 'rxjs/operators';
import * as AuthActions from './auth.actions';
import { LoginService } from '../../auth/login.service';
import { SessionContextService } from '../../common-library/services/session-context.service';

@Injectable()
export class AuthEffects {

  // ─── Login ────────────────────────────────────────────────────────────────────

  login$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.login),
      exhaustMap(({ username, password }) =>
        this.loginService.login(username, password).pipe(
          map(response => {
            if (response.data?.mfaRequired) {
              return AuthActions.loginFailure({ error: 'Enter your two-factor code on the sign-in screen.' });
            }
            const session = this.loginService.getUserSession();
            if (session) {
              return AuthActions.loginSuccess({ session });
            }
            return AuthActions.loginFailure({ error: 'Session could not be established.' });
          }),
          catchError(err =>
            of(AuthActions.loginFailure({ error: err.message || 'Login failed.' }))
          )
        )
      )
    )
  );

  loginSuccess$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.loginSuccess),
      tap(({ session }) => {
        this.sessionContext.setSession(session);
        if (session.forcePasswordChange) {
          this.router.navigate(['/auth/change-password']);
        } else {
          this.router.navigate(['/home']);
        }
      })
    ),
    { dispatch: false }
  );

  // ─── Logout ───────────────────────────────────────────────────────────────────

  logout$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.logout, AuthActions.sessionExpired),
      tap(action => {
        this.dialog.closeAll();
        if (action.type === AuthActions.logout.type) {
          // Revoke the token server-side first (it needs the token), then it clears storage and routes to login.
          this.loginService.logoutEverywhere();
          this.sessionContext.clearSession();
        } else {
          this.sessionContext.clearSession();
          this.router.navigate(['/auth/login']);
        }
      }),
      map(() => AuthActions.logoutSuccess())
    )
  );

  // ─── Restore Session ──────────────────────────────────────────────────────────

  restoreSession$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.restoreSession),
      map(() => {
        const session = this.loginService.getUserSession();
        if (session && this.loginService.isUserLoggedIn()) {
          this.sessionContext.refreshSession();
          return AuthActions.restoreSessionSuccess({ session });
        }
        return AuthActions.restoreSessionFailure();
      })
    )
  );

  // ─── Change Password ──────────────────────────────────────────────────────────

  changePassword$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.changePassword),
      exhaustMap(({ oldPassword, newPassword }) =>
        // The change revokes the current token, so sign in again with the new password.
        this.loginService.changePasswordAndSignIn(oldPassword, newPassword).pipe(
          map(() => AuthActions.changePasswordSuccess()),
          catchError(err =>
            of(AuthActions.changePasswordFailure({ error: err.message || 'Password change failed.' }))
          )
        )
      )
    )
  );

  changePasswordSuccess$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.changePasswordSuccess),
      tap(() => {
        this.loginService.clearPasswordChangeFlag();
        const session = this.loginService.getUserSession();
        if (session) {
          this.sessionContext.setSession(session);
        }
        this.router.navigate([this.loginService.homeRoute()]);
      })
    ),
    { dispatch: false }
  );

  constructor(
    private actions$: Actions,
    private loginService: LoginService,
    private sessionContext: SessionContextService,
    private router: Router,
    private dialog: MatDialog
  ) {}
}
