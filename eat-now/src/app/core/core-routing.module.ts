import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { OutletOnboardingComponent } from './outlet-onboarding/outlet-onboarding.component';
import { StaffOnboardingComponent } from './staff-onboarding/staff-onboarding.component';
import { StaffOnboardingGetAllComponent } from './staff-onboarding-get-all/staff-onboarding-get-all.component';
import { OutletsComponent } from './outlets/outlets.component';


import { MenuComponent } from './menu/menu.component';
import { CategoryComponent } from './category/category.component';

import { MenuListComponent } from './menu-list/menu-list.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { UserProfileComponent } from './user-profile/user-profile.component';
import { ErrorPagesComponent } from './error-pages/error-pages.component';
import { roleGuard } from '../auth/role.guard';
import { featureGuard } from '../auth/feature.guard';

const routes: Routes = [
  { path: 'dashboard', component: DashboardComponent, data: { breadcrumb: 'Dashboard', icon: 'dashboard' } },
  { path: 'outlet-onboarding', component: OutletOnboardingComponent, data: { breadcrumb: 'Outlet Onboarding' } },
  {
    path: 'hostel-details',
    loadComponent: () => import('./hostel-details/hostel-details.component').then(m => m.HostelDetailsComponent),
    data: { breadcrumb: 'Hostel Details' }
  },
  {
    path: 'utility-billing',
    loadComponent: () => import('./utility-billing/utility-billing.component').then(m => m.UtilityBillingComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN', 'FINANCE_MANAGER'], permissions: ['BILLING'], feature: 'UTILITY_BILLING', breadcrumb: 'Electricity & water' }
  },
  {
    path: 'hostel-features',
    loadComponent: () => import('./hostel-features/hostel-features.component').then(m => m.HostelFeaturesComponent),
    canActivate: [roleGuard],
    data: { roles: ['SUPER_ADMIN'], breadcrumb: 'Hostel features' }
  },
  {
    path: 'rooms',
    loadComponent: () => import('./rooms/rooms.component').then(m => m.RoomsComponent),
    canActivate: [roleGuard],
    data: { roles: ['SUPER_ADMIN'], permissions: ['PROPERTY'], breadcrumb: 'Rooms' }
  },
  { path: 'outlet-onboarding/:id', loadComponent: () => import('./outlet-onboarding/client-onboarding-detail/client-onboarding-detail.component').then(m => m.ClientOnboardingDetailComponent), data: { breadcrumb: 'Onboarding Detail' } },
  { path: 'staff-onboarding', component: StaffOnboardingComponent, canActivate: [roleGuard], data: { roles: ['CEO'], permissions: ['STAFF:CREATE', 'STAFF:EDIT'], breadcrumb: 'Staff Onboarding' } },
  { path: 'staff-onboarding-getAll', component: StaffOnboardingGetAllComponent, canActivate: [roleGuard], data: { roles: ['CEO'], permissions: ['STAFF'], breadcrumb: 'Staff List' } },
  { path: 'outlet-getAll', component: OutletsComponent, data: { breadcrumb: 'Outlets' } },
  { path: 'category', component: CategoryComponent, data: { breadcrumb: 'Category Management' } },
  { path: 'menu', component: MenuComponent, data: { breadcrumb: 'Menu Management' } },
  { path: 'menu-list', component: MenuListComponent, data: { breadcrumb: 'Menu List' } },

  // Lazy Loaded Feature Modules
  {
    path: 'inventory',
    loadChildren: () => import('../features/inventory/inventory.module').then(m => m.InventoryModule),
    canActivate: [roleGuard],
    // Matches backend grants: stores staff, procurement viewers (finance) and vendors. STAFF has no inventory access.
    data: { roles: ['CEO'], permissions: ['INVENTORY', 'PROCUREMENT', 'VENDOR_PORTAL'], breadcrumb: 'Inventory' }
  },
  {
    path: 'tenant',
    loadChildren: () => import('../features/tenant/tenant.module').then(m => m.TenantModule),
    data: { breadcrumb: 'Tenants' }
  },
  {
    path: 'operations',
    loadChildren: () => import('../features/operations/operations.module').then(m => m.OperationsModule),
    canActivate: [roleGuard],
    data: { roles: ['CEO'], permissions: ['COMPLAINTS', 'ANNOUNCEMENTS'], breadcrumb: 'Operations' }
  },
  {
    path: 'finance',
    loadChildren: () => import('../features/finance/finance.module').then(m => m.FinanceModule),
    data: { breadcrumb: 'Finance' }
  },

  { path: 'reports', loadComponent: () => import('./reports/reports.component').then(m => m.ReportsComponent), canActivate: [roleGuard], data: { roles: ['CEO'], permissions: ['REPORTS'], breadcrumb: 'Reports' } },

  { path: 'branch-onboarding', loadComponent: () => import('./branch-onboarding/branch-onboarding.component').then(m => m.BranchOnboardingComponent), canActivate: [roleGuard], data: { roles: ['CEO'], permissions: ['BRANCHES:CREATE'], breadcrumb: 'Branch Onboarding' } },
  { path: 'branches-management', loadComponent: () => import('./branches-management/branches-management.component').then(m => m.BranchesManagementComponent), canActivate: [roleGuard], data: { roles: ['CEO'], permissions: ['BRANCHES'], breadcrumb: 'Branches Management' } },
  {
    path: 'audit-log',
    loadComponent: () => import('./audit-log/audit-log.component').then(m => m.AuditLogComponent),
    canActivate: [roleGuard],
    // v2 guide: Settings > Audit trail is for the owner, Zeste admins and the CEO.
    data: { roles: ['SUPER_ADMIN', 'ADMIN', 'CEO'], breadcrumb: 'Audit trail' }
  },
  { path: 'user-profile', component: UserProfileComponent, data: { breadcrumb: 'User Profile' } },
  { path: 'error/:code', component: ErrorPagesComponent, data: { breadcrumb: 'Error' } },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class CoreRoutingModule { }
