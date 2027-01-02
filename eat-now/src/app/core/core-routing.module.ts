import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { OutletOnboardingComponent } from './outlet-onboarding/outlet-onboarding.component';
import { StaffOnboardingComponent } from './staff-onboarding/staff-onboarding.component';
import { StaffOnboardingGetAllComponent } from './staff-onboarding-get-all/staff-onboarding-get-all.component';
import { OutletsComponent } from './outlets/outlets.component';
import { leaveGuard } from './outlet-onboarding/leave.guard';


import { MenuComponent } from './menu/menu.component';
import { CategoryComponent } from './category/category.component';

import { MenuListComponent } from './menu-list/menu-list.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { UserProfileComponent } from './user-profile/user-profile.component';
import { ErrorPagesComponent } from './error-pages/error-pages.component';
import { roleGuard } from '../auth/role.guard';
import { featureGuard } from '../auth/feature.guard';
import { planModuleGuard } from '../shared/services/plan-module.guard';

const routes: Routes = [
  { path: 'dashboard', component: DashboardComponent, canActivate: [roleGuard], data: { breadcrumb: 'Dashboard', icon: 'dashboard' } },
  { path: 'hostel-applications', loadComponent: () => import('./hostel-applications/hostel-applications.component').then(m => m.HostelApplicationsComponent), canActivate: [roleGuard], data: { roles: ['CEO'], breadcrumb: 'Applications' } },
  { path: 'outlet-onboarding', component: OutletOnboardingComponent, canDeactivate: [leaveGuard], data: { breadcrumb: 'Hostel Onboarding' } },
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
    path: 'enquiries',
    loadComponent: () => import('./enquiries/enquiries.component').then(m => m.EnquiriesComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN'], permissions: ['RESIDENTS'], feature: 'ENQUIRIES', breadcrumb: 'Enquiries & waitlist' }
  },
  {
    path: 'room-changes',
    loadComponent: () => import('./room-changes/room-changes.component').then(m => m.RoomChangesComponent),
    canActivate: [roleGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN'], permissions: ['RESIDENTS'], breadcrumb: 'Room changes' }
  },
  {
    path: 'visitors',
    loadComponent: () => import('./visitors/visitors.component').then(m => m.VisitorsComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN', 'PROPERTY_MANAGER', 'OPERATIONS_MANAGER', 'STAFF'], permissions: ['RESIDENTS'], feature: 'VISITORS', breadcrumb: 'Visitors' }
  },
  {
    path: 'housekeeping',
    loadComponent: () => import('./housekeeping/housekeeping.component').then(m => m.HousekeepingComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN'], permissions: ['COMPLAINTS'], feature: 'HOUSEKEEPING', breadcrumb: 'Housekeeping' }
  },
  {
    path: 'feedback',
    loadComponent: () => import('./feedback/feedback.component').then(m => m.FeedbackComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN'], permissions: ['RESIDENTS'], feature: 'FEEDBACK', breadcrumb: 'Feedback & referrals' }
  },
  {
    path: 'staff-attendance',
    loadComponent: () => import('./staff-attendance/staff-attendance.component').then(m => m.StaffAttendanceComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN'], permissions: ['STAFF'], feature: 'STAFF_ATTENDANCE', breadcrumb: 'Staff attendance' }
  },
  {
    path: 'mess-attendance',
    loadComponent: () => import('./mess-attendance/mess-attendance.component').then(m => m.MessAttendanceComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN'], permissions: ['FOOD'], feature: 'MESS_ATTENDANCE', breadcrumb: 'Mess attendance' }
  },
  {
    path: 'agreements',
    loadComponent: () => import('./agreements/agreements.component').then(m => m.AgreementsComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN', 'PROPERTY_MANAGER'], permissions: ['RESIDENTS'], feature: 'AGREEMENTS', breadcrumb: 'Rent agreements' }
  },
  {
    path: 'gst-invoices',
    loadComponent: () => import('./gst-invoices/gst-invoices.component').then(m => m.GstInvoicesComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN', 'FINANCE_MANAGER'], permissions: ['BILLING'], feature: 'GST_INVOICES', breadcrumb: 'GST invoices' }
  },
  {
    path: 'reminders',
    loadComponent: () => import('./reminders/reminders.component').then(m => m.RemindersComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN', 'FINANCE_MANAGER'], permissions: ['BILLING'], feature: 'REMINDERS', breadcrumb: 'Dues reminders' }
  },
  {
    path: 'room-rules',
    loadComponent: () => import('./room-rules/room-rules.component').then(m => m.RoomRulesComponent),
    canActivate: [roleGuard, featureGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN'], permissions: ['PROPERTY'], feature: 'ROOM_RULES', breadcrumb: 'Room rules' }
  },
  {
    path: 'insights',
    loadComponent: () => import('./insights/insights.component').then(m => m.InsightsComponent),
    canActivate: [roleGuard],
    data: { roles: ['SUPER_ADMIN', 'ADMIN', 'FINANCE_MANAGER', 'PROPERTY_MANAGER'], permissions: ['REPORTS'], breadcrumb: 'Insights' }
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
  { path: 'outlet-onboarding/:id', loadComponent: () => import('./outlet-onboarding/client-onboarding-detail/client-onboarding-detail.component').then(m => m.ClientOnboardingDetailComponent), canActivate: [roleGuard], data: { roles: ['ADMIN', 'CEO'], breadcrumb: 'Onboarding Detail' } },
  { path: 'staff-onboarding', component: StaffOnboardingComponent, canActivate: [roleGuard], data: { roles: ['CEO'], permissions: ['STAFF:CREATE', 'STAFF:EDIT'], breadcrumb: 'Staff Onboarding' } },
  { path: 'staff-onboarding-getAll', component: StaffOnboardingGetAllComponent, canActivate: [roleGuard], data: { roles: ['CEO'], permissions: ['STAFF'], breadcrumb: 'Staff List' } },
  { path: 'outlet-getAll', component: OutletsComponent, canActivate: [roleGuard], data: { roles: ['ADMIN', 'CEO'], breadcrumb: 'Hostels' } },
  { path: 'category', component: CategoryComponent, canActivate: [roleGuard], data: { roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'], permissions: ['FOOD'], breadcrumb: 'Category Management' } },
  { path: 'menu', component: MenuComponent, canActivate: [roleGuard], data: { roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'], permissions: ['FOOD'], breadcrumb: 'Menu Management' } },
  { path: 'menu-list', component: MenuListComponent, canActivate: [roleGuard], data: { roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'], permissions: ['FOOD'], breadcrumb: 'Menu List' } },

  // Lazy Loaded Feature Modules
  {
    path: 'inventory',
    loadChildren: () => import('../features/inventory/inventory.module').then(m => m.InventoryModule),
    canActivate: [roleGuard, planModuleGuard],
    // Matches backend grants: stores staff, procurement viewers (finance) and vendors. STAFF has no inventory access.
    data: { roles: ['CEO'], permissions: ['INVENTORY', 'PROCUREMENT', 'VENDOR_PORTAL'], planModule: 'INVENTORY', breadcrumb: 'Inventory' }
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

  { path: 'reports', loadComponent: () => import('./reports/reports.component').then(m => m.ReportsComponent), canActivate: [roleGuard, planModuleGuard], data: { roles: ['CEO'], permissions: ['REPORTS'], planModule: 'ADVANCED_REPORTS', breadcrumb: 'Reports' } },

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
