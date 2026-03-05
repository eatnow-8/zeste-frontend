import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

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

const routes: Routes = [
    { path: 'dashboard', component: InventoryDashboardComponent, data: { breadcrumb: 'Inventory Dashboard' } },
    { path: 'units', component: InventoryUnitsComponent, data: { breadcrumb: 'Units' } },
    { path: 'items', component: InventoryItemsComponent, data: { breadcrumb: 'Items' } },
    { path: 'items-categories', component: InventoryItemsCategoriesComponent, data: { breadcrumb: 'Item Categories' } },
    { path: 'stocks', component: InventoryStocksComponent, data: { breadcrumb: 'Stock Management' } },
    { path: 'movements', component: InventoryMovementsComponent, data: { breadcrumb: 'Movements' } },
    { path: 'purchase-orders', component: InventoryPurchaseOrdersComponent, data: { breadcrumb: 'Purchase Orders' } },
    { path: 'suppliers', component: InventorySuppliersComponent, data: { breadcrumb: 'Suppliers' } },
    { path: 'reports', component: InventoryReportsComponent, data: { breadcrumb: 'Reports' } },
    { path: 'settings', component: InventorySettingsComponent, data: { breadcrumb: 'Settings' } },
    { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class InventoryRoutingModule { }
