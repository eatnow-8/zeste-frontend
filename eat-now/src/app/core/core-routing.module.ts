import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { OutletOnboardingComponent } from './outlet-onboarding/outlet-onboarding.component';
import { ProductConfigComponent } from './product-config/product-config.component';
import { StaffOnboardingComponent } from './staff-onboarding/staff-onboarding.component';
import { StaffOnboardingGetAllComponent } from './staff-onboarding-get-all/staff-onboarding-get-all.component';
import { OutletsComponent } from './outlets/outlets.component';


import { MenuComponent } from './menu/menu.component';
import { CategoryComponent } from './category/category.component';

import { TenantManagementComponent } from './tenant-management/tenant-management.component';
import { PaymentManagementComponent } from './payment-management/payment-management.component';
import { MaintenanceManagementComponent } from './maintenance-management/maintenance-management.component';
import { ExpensesManagementComponent } from './expenses-management/expenses-management.component';
import { MaintenanceCategoryComponent } from './maintenance-category/maintenance-category.component';
import { ExpensesCategoryComponent } from './expenses-category/expenses-category.component';
import { MenuListComponent } from './menu-list/menu-list.component';
import { InventoryUnitsComponent } from './inventory-units/inventory-units.component';
import { InventoryItemsComponent } from './inventory-items/inventory-items.component';
import { InventoryItemsCategoriesComponent } from './inventory-items-categories/inventory-items-categories.component';
import { InventoryStocksComponent } from './inventory-stocks/inventory-stocks.component';
import { InventoryMovementsComponent } from './inventory-movements/inventory-movements.component';
import { InventoryPurchaseOrdersComponent } from './inventory-purchase-orders/inventory-purchase-orders.component';
import { InventorySuppliersComponent } from './inventory-suppliers/inventory-suppliers.component';
import { InventoryReportsComponent } from './inventory-reports/inventory-reports.component';
import { InventorySettingsComponent } from './inventory-settings/inventory-settings.component';
import { InventoryDashboardComponent } from './inventory-dashboard/inventory-dashboard.component';
import { SubscriptionPackagesComponent } from './subscription-packages/subscription-packages.component';
import { SubscriptionPackagesModalComponent } from './subscription-packages-modal/subscription-packages-modal.component';
import { SubscriptionBillingHistoryComponent } from './subscription-billing-history/subscription-billing-history.component';
import { AnnouncementsComponent } from './announcements/announcements.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { TenantAnnouncementsComponent } from './tenant-announcements/tenant-announcements.component';
import { TenantComplaintsComponent } from './tenant-complaints/tenant-complaints.component';
import { TenantMenuComponent } from './tenant-menu/tenant-menu.component';
import { TenantPayRentComponent } from './tenant-pay-rent/tenant-pay-rent.component';
import { UserProfileComponent } from './user-profile/user-profile.component';
import { ErrorPagesComponent } from './error-pages/error-pages.component';

const routes: Routes = [
  { path: 'dashboard', component: DashboardComponent },
  { path: 'product-config', component: ProductConfigComponent },
  { path: 'outlet-onboarding', component: OutletOnboardingComponent },
  { path: 'staff-onboarding', component: StaffOnboardingComponent },
  { path: 'staff-onboarding-getAll', component: StaffOnboardingGetAllComponent },
  { path: 'outlet-getAll', component: OutletsComponent },
  { path: 'category', component: CategoryComponent },
  { path: 'menu', component: MenuComponent },

  { path: 'tenant-management', component: TenantManagementComponent },
  { path: 'payment-management', component: PaymentManagementComponent },
  { path: 'maintenance-management', component: MaintenanceManagementComponent },
  { path: 'expenses-management', component: ExpensesManagementComponent },
  { path: 'maintenance-category', component: MaintenanceCategoryComponent },
  { path: 'expenses-category', component: ExpensesCategoryComponent },
  { path: 'menu-list', component: MenuListComponent },
  { path: 'inventory-dashboard', component: InventoryDashboardComponent },
  { path: 'inventory-unit', component: InventoryUnitsComponent },
  { path: 'inventory-items', component: InventoryItemsComponent },
  { path: 'inventory-items-categories', component: InventoryItemsCategoriesComponent },
  { path: 'inventory-stocks', component: InventoryStocksComponent },
  { path: 'inventory-movements', component: InventoryMovementsComponent },
  { path: 'inventory-purchase-orders', component: InventoryPurchaseOrdersComponent },
  { path: 'inventory-suppliers', component: InventorySuppliersComponent },
  { path: 'inventory-reports', component: InventoryReportsComponent },
  { path: 'inventory-settings', component: InventorySettingsComponent },
  { path: 'subscription-packages', component: SubscriptionPackagesComponent },
  { path: 'subscription-packages-modal', component: SubscriptionPackagesModalComponent },
  { path: 'subscription-billing-history', component: SubscriptionBillingHistoryComponent },
  { path: 'announcements', component: AnnouncementsComponent },
  { path: 'tenant-announcements', component: TenantAnnouncementsComponent },
  { path: 'tenant-complaints', component: TenantComplaintsComponent },
  { path: 'tenant-menu', component: TenantMenuComponent },
  { path: 'tenant-pay-rent', component: TenantPayRentComponent },
  { path: 'user-profile', component: UserProfileComponent },
  { path: 'error/:code', component: ErrorPagesComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class CoreRoutingModule { }
