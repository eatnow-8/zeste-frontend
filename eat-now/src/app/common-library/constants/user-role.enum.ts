/**
 * UserRole Enum
 * Canonical role names used throughout the application for route guards,
 * permission checks, and UI rendering.
 *
 * These are the *normalized* role values (ROLE_ prefix stripped, uppercased)
 * to match the normalization done in LoginService.hasAnyRole().
 * The backend JWT may carry roles as "ROLE_ADMIN" — the guards normalize them
 * to "ADMIN" before comparing, so always use these enum values in templates and guards.
 */
export enum UserRole {
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
  MANAGER = 'MANAGER',
  STAFF = 'STAFF',
  TENANT = 'TENANT',
  USER = 'USER',
}
