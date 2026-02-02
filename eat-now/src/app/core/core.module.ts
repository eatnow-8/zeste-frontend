// core.module.ts
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';

import { CoreRoutingModule } from './core-routing.module';
import { SharedRoutingModule } from '../shared/shared-routing.module';
import { SharedModule } from '../shared/shared.module';
import { MaterialModule } from '../material/material.module';

// ng2-charts - Import BaseChartDirective for this module
import { BaseChartDirective } from 'ng2-charts';

// All your component imports...
import { ProductConfigComponent } from './product-config/product-config.component';
import { OutletOnboardingComponent } from './outlet-onboarding/outlet-onboarding.component';

import { OutletsComponent } from './outlets/outlets.component';
import { StaffOnboardingComponent } from './staff-onboarding/staff-onboarding.component';
import { StaffOnboardingGetAllComponent } from './staff-onboarding-get-all/staff-onboarding-get-all.component';


import { MenuComponent } from './menu/menu.component';
import { MenuModalComponent } from './menu-modal/menu-modal.component';
import { CategoryComponent } from './category/category.component';
import { CategoryModalComponent } from './category-modal/category-modal.component';

import { TenantManagementComponent } from './tenant-management/tenant-management.component';
import { TenantManagementModalComponent } from './tenant-management-modal/tenant-management-modal.component';
import { PaymentManagementComponent } from './payment-management/payment-management.component';
import { PaymentManagementModalComponent } from './payment-management-modal/payment-management-modal.component';
import { MaintenanceManagementComponent } from './maintenance-management/maintenance-management.component';
import { ExpensesManagementComponent } from './expenses-management/expenses-management.component';
import { ExpensesManagementModalComponent } from './expenses-management-modal/expenses-management-modal.component';

import { MaintenanceCategoryComponent } from './maintenance-category/maintenance-category.component';
import { MaintenanceManagementModalComponent } from './maintenance-management-modal/maintenance-management-modal.component';
import { MaintenanceCategoryModalComponent } from './maintenance-category-modal/maintenance-category-modal.component';
import { ExpensesCategoryComponent } from './expenses-category/expenses-category.component';
import { ExpensesCategoryModalComponent } from './expenses-category-modal/expenses-category-modal.component';
import { MenuListComponent } from './menu-list/menu-list.component';
import { InventoryDashboardComponent } from './inventory-dashboard/inventory-dashboard.component';
import { InventoryUnitsComponent } from './inventory-units/inventory-units.component';
import { InventoryItemsComponent } from './inventory-items/inventory-items.component';
import { InventoryItemsCategoriesComponent } from './inventory-items-categories/inventory-items-categories.component';
import { InventoryStocksComponent } from './inventory-stocks/inventory-stocks.component';
import { InventoryMovementsComponent } from './inventory-movements/inventory-movements.component';
import { InventoryPurchaseOrdersComponent } from './inventory-purchase-orders/inventory-purchase-orders.component';
import { InventorySuppliersComponent } from './inventory-suppliers/inventory-suppliers.component';
import { InventoryReportsComponent } from './inventory-reports/inventory-reports.component';
import { InventorySettingsComponent } from './inventory-settings/inventory-settings.component';
import { SubscriptionPackagesComponent } from './subscription-packages/subscription-packages.component';
import { SubscriptionPackagesModalComponent } from './subscription-packages-modal/subscription-packages-modal.component';
import { InventoryUnitsPopupComponent } from './inventory-units-popup/inventory-units-popup.component';
import { InventoryItemsModalComponent } from './inventory-items-modal/inventory-items-modal.component';
import { InventoryItemsCategoriesModalComponent } from './inventory-items-categories-modal/inventory-items-categories-modal.component';
import { InventoryStocksModalComponent } from './inventory-stocks-modal/inventory-stocks-modal.component';
import { InventoryMovementsModalComponent } from './inventory-movements-modal/inventory-movements-modal.component';
import { InventoryPurchaseOrdersModalComponent } from './inventory-purchase-orders-modal/inventory-purchase-orders-modal.component';
import { InventorySuppliersModalComponent } from './inventory-suppliers-modal/inventory-suppliers-modal.component';
import { SubscriptionBillingHistoryComponent } from './subscription-billing-history/subscription-billing-history.component';
import { AnnouncementsComponent } from './announcements/announcements.component';
import { AnnouncementsModalComponent } from './announcements-modal/announcements-modal.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TenantMenuComponent } from './tenant-menu/tenant-menu.component';
import { TenantComplaintsComponent } from './tenant-complaints/tenant-complaints.component';
import { TenantAnnouncementsComponent } from './tenant-announcements/tenant-announcements.component';
import { TenantPayRentComponent } from './tenant-pay-rent/tenant-pay-rent.component';
import { UserProfileComponent } from './user-profile/user-profile.component';
import { ErrorPagesComponent } from './error-pages/error-pages.component';

@NgModule({
  declarations: [
    ProductConfigComponent,
    OutletOnboardingComponent,

    OutletsComponent,
    StaffOnboardingComponent,
    StaffOnboardingGetAllComponent,

    MenuComponent,
    MenuModalComponent,
    CategoryComponent,
    CategoryModalComponent,

    TenantManagementComponent,
    TenantManagementModalComponent,
    PaymentManagementComponent,
    PaymentManagementModalComponent,
    MaintenanceManagementComponent,
    ExpensesManagementComponent,
    ExpensesManagementModalComponent,

    MaintenanceCategoryComponent,
    MaintenanceManagementModalComponent,
    MaintenanceCategoryModalComponent,
    ExpensesCategoryComponent,
    ExpensesCategoryModalComponent,
    MenuListComponent,
    InventoryDashboardComponent,
    InventoryUnitsComponent,
    InventoryItemsComponent,
    InventoryItemsCategoriesComponent,
    InventoryStocksComponent,
    InventoryMovementsComponent,
    InventoryPurchaseOrdersComponent,
    InventorySuppliersComponent,
    InventoryReportsComponent,
    InventorySettingsComponent,
    SubscriptionPackagesComponent,
    SubscriptionPackagesModalComponent,
    InventoryUnitsPopupComponent,
    InventoryItemsModalComponent,
    InventoryItemsCategoriesModalComponent,
    InventoryStocksModalComponent,
    InventoryMovementsModalComponent,
    InventoryPurchaseOrdersModalComponent,
    InventorySuppliersModalComponent,
    SubscriptionBillingHistoryComponent,
    AnnouncementsComponent,
    AnnouncementsModalComponent,
    DashboardComponent,
    TenantMenuComponent,
    TenantComplaintsComponent,
    TenantAnnouncementsComponent,
    TenantPayRentComponent,
    UserProfileComponent,
    ErrorPagesComponent
  ],
  imports: [
    CommonModule,
    CoreRoutingModule,
    SharedRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    HttpClientModule,
    SharedModule,
    MaterialModule,
    MatCardModule,
    MatSlideToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    BaseChartDirective,
    NgxMaterialTimepickerModule
  ],
  providers: [
    DatePipe
  ]
})
export class CoreModule { }