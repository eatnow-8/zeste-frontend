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

const routes: Routes = [
  { path: 'dashboard', component: DashboardComponent },
  { path: 'outlet-onboarding', component: OutletOnboardingComponent },
  { path: 'staff-onboarding', component: StaffOnboardingComponent },
  { path: 'staff-onboarding-getAll', component: StaffOnboardingGetAllComponent },
  { path: 'outlet-getAll', component: OutletsComponent },
  { path: 'category', component: CategoryComponent },
  { path: 'menu', component: MenuComponent },
  { path: 'menu-list', component: MenuListComponent },

  // Lazy Loaded Feature Modules
  {
    path: 'inventory',
    loadChildren: () => import('../features/inventory/inventory.module').then(m => m.InventoryModule),
    canActivate: [roleGuard],
    data: { roles: ['ADMIN', 'SUPER_ADMIN', 'STAFF', 'INVENTORY_MANAGER', 'CEO'] }
  },
  {
    path: 'tenant',
    loadChildren: () => import('../features/tenant/tenant.module').then(m => m.TenantModule)
    // No guard here as it contains both Admin (Management) and User (Portal) routes
  },
  {
    path: 'operations',
    loadChildren: () => import('../features/operations/operations.module').then(m => m.OperationsModule),
    canActivate: [roleGuard],
    data: { roles: ['ADMIN', 'SUPER_ADMIN', 'STAFF', 'OPERATIONS_MANAGER', 'CEO'] }
  },
  {
    path: 'finance',
    loadChildren: () => import('../features/finance/finance.module').then(m => m.FinanceModule)
    // No guard here as it might contain subscription handling for tenants
  },

  { path: 'user-profile', component: UserProfileComponent },
  { path: 'error/:code', component: ErrorPagesComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class CoreRoutingModule { }
