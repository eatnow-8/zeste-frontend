/**
 * UserRole Enum
 * Built-in role codes issued by UAM (no ROLE_ prefix). Source of truth:
 * zeste-common ZestePrivilegeProperties.defaultRoles().
 *
 * Hostel owners can also create custom roles, so feature access should be
 * checked with permissions (AppModule below) wherever possible; role lists are
 * only for pages that are inherently tied to one kind of user (e.g. resident pages).
 */
export enum UserRole {
  /** Zeste platform administrator: all hostels, platform settings, plan prices. */
  CEO = 'CEO',
  /** Zeste operations admin: works inside all hostels, no platform settings. */
  ADMIN = 'ADMIN',
  /** Hostel owner: everything in their own hostel and branches. */
  SUPER_ADMIN = 'SUPER_ADMIN',
  PROPERTY_MANAGER = 'PROPERTY_MANAGER',
  FINANCE_MANAGER = 'FINANCE_MANAGER',
  INVENTORY_MANAGER = 'INVENTORY_MANAGER',
  OPERATIONS_MANAGER = 'OPERATIONS_MANAGER',
  STAFF = 'STAFF',
  /** Resident. */
  TENANT = 'TENANT',
  /** Supplier: own purchase orders only. */
  VENDOR = 'VENDOR',
}

/**
 * Permission modules used by the backend (`MODULE:ACTION`, e.g. `BILLING:APPROVE`).
 * The login response lists the user's expanded permissions.
 */
export enum AppModule {
  BRANCHES = 'BRANCHES',
  USERS = 'USERS',
  PROPERTY = 'PROPERTY',
  RESIDENTS = 'RESIDENTS',
  BILLING = 'BILLING',
  COMPLAINTS = 'COMPLAINTS',
  FOOD = 'FOOD',
  STAFF = 'STAFF',
  ANNOUNCEMENTS = 'ANNOUNCEMENTS',
  REPORTS = 'REPORTS',
  FILES = 'FILES',
  SETTINGS = 'SETTINGS',
  INVENTORY = 'INVENTORY',
  PROCUREMENT = 'PROCUREMENT',
  SUBSCRIPTION = 'SUBSCRIPTION',
  SELF_SERVICE = 'SELF_SERVICE',
  SEARCH = 'SEARCH',
  AUDIT = 'AUDIT',
  DASHBOARD = 'DASHBOARD',
  VENDOR_PORTAL = 'VENDOR_PORTAL',
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
}
