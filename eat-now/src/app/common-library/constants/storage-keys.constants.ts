/**
 * Storage Keys Constants
 * Single source of truth for all sessionStorage key names used across the application.
 * Import this constant in any service that reads/writes session storage to prevent
 * magic-string duplication and key-name drift between LoginService, TokenService, and ApiService.
 */
export const StorageKeys = {
  ACCESS_TOKEN: 'zeste_access_token',
  TEMP_TOKEN: 'zeste_temp_token',
  USER_SESSION: 'zeste_user_session',
  FORCE_PASSWORD_CHANGE: 'zeste_force_pwd_change',
  LOGIN_PWD: 'zeste_login_pwd',
  CLIENT_ID: 'zeste_client_id',
  CHILD_ID: 'zeste_child_id',
  REFRESH_TOKEN: 'zeste_refresh_token',
} as const;

export type StorageKeyName = (typeof StorageKeys)[keyof typeof StorageKeys];
