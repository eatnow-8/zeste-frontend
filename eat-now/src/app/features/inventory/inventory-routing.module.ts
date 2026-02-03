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
    { path: 'dashboard', component: InventoryDashboardComponent },
    { path: 'units', component: InventoryUnitsComponent },
    { path: 'items', component: InventoryItemsComponent },
    { path: 'items-categories', component: InventoryItemsCategoriesComponent },
    { path: 'stocks', component: InventoryStocksComponent },
    { path: 'movements', component: InventoryMovementsComponent },
    { path: 'purchase-orders', component: InventoryPurchaseOrdersComponent },
    { path: 'suppliers', component: InventorySuppliersComponent },
    { path: 'reports', component: InventoryReportsComponent },
    { path: 'settings', component: InventorySettingsComponent },
    { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class InventoryRoutingModule { }
