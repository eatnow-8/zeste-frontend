import { Injectable, signal, computed, effect } from '@angular/core';
import { TokenService } from './token.service';
import { UserSession, DecodedToken, branchIdFromToken } from '../../auth/models/auth.models';

/**
 * Session Context Service
 * Centralized reactive state management for user session and multi-tenant context.
 * Uses Angular Signals for fine-grained reactivity and optimal performance.
 * 
 * Addresses SWOT 4.3: State Management (Fragmentation)
 */
@Injectable({
  providedIn: 'root'
})
export class SessionContextService {
  
  // ─── Private Signals ────────────────────────────────────────────────────────
  
  private _session = signal<UserSession | null>(null);
  private _isLoading = signal<boolean>(false);
  private _error = signal<string | null>(null);

  // ─── Public Readonly Signals (Exposed view) ───────────────────────────────
  
  public readonly session = this._session.asReadonly();
  public readonly isLoading = this._isLoading.asReadonly();
  public readonly error = this._error.asReadonly();
  
  // ─── Computed Signals (Derived State) ──────────────────────────────────────
  
  /** Whether the user is currently authenticated */
  public readonly isAuthenticated = computed(() => !!this._session());
  
  /** Current Client ID (Branch/Tenant) context */
  public readonly clientId = computed(() => this._session()?.clientId || '');
  
  /** Current Child ID (Sub-branch) context, if any */
  public readonly childId = computed(() => this._session()?.childId || null);
  
  /** Current Username */
  public readonly username = computed(() => this._session()?.username || '');
  
  /** Current User Roles */
  public readonly roles = computed(() => this._session()?.roles || []);

  /** Check if user is Super Admin */
  public readonly isSuperAdmin = computed(() => 
    this.roles().some(role => role.replace('ROLE_', '').toUpperCase() === 'SUPER_ADMIN')
  );

  constructor(private tokenService: TokenService) {
    // Synchronize session from TokenService on initialization
    this.refreshSession();
  }

  /**
   * Refresh the local signal state from TokenService/sessionStorage
   */
  public refreshSession(): void {
    const session = this.tokenService.getUserSession();
    if (session) {
      this._session.set(session);
    } else {
      // If session not found, try to reconstitute from token if available
      const token = this.tokenService.getAccessToken();
      if (token) {
        const payload = this.tokenService.decodeTokenPayload(token);
        if (payload) {
          const reconstitutedSession: UserSession = {
            username: payload.sub,
            token: token,
            roles: payload.roles,
            clientId: payload.clientId,
            childId: branchIdFromToken(payload),
            issuedAt: new Date(payload.iat * 1000),
            expiresAt: new Date(payload.exp * 1000),
            forcePasswordChange: this.tokenService.isForcePasswordChange()
          };
          this._session.set(reconstitutedSession);
        }
      } else {
        this._session.set(null);
      }
    }
  }

  /**
   * Update the current session
   * @param session - New user session
   */
  public setSession(session: UserSession | null): void {
    this._session.set(session);
    if (session) {
      this.tokenService.setUserSession(session);
      this.tokenService.setAccessToken(session.token);
    } else {
      this.tokenService.clearAllTokens();
    }
  }

  /**
   * Clear the current session (Logout)
   */
  public clearSession(): void {
    this._session.set(null);
    this.tokenService.clearAllTokens();
  }

  /**
   * Update specific session properties
   * @param partialSession - Partially updated session data
   */
  public updateSession(partialSession: Partial<UserSession>): void {
    const current = this._session();
    if (current) {
      const updated = { ...current, ...partialSession };
      this.setSession(updated);
    }
  }

  /**
   * Helper to set loading state
   */
  public setLoading(loading: boolean): void {
    this._isLoading.set(loading);
  }

  /**
   * Helper to set error state
   */
  public setError(error: string | null): void {
    this._error.set(error);
  }
}
