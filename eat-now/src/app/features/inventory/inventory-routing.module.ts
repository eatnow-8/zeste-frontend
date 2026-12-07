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
import { InventoryWarehouseComponent } from './inventory-warehouse/inventory-warehouse.component';
import { InventoryOutOfStockComponent } from './inventory-out-of-stock/inventory-out-of-stock.component';
import { InventoryPartialOrdersComponent } from './inventory-partial-orders/inventory-partial-orders.component';
import { InventoryLeftoverOrdersComponent } from './inventory-leftover-orders/inventory-leftover-orders.component';
import { InventoryVendorMappingComponent } from './inventory-vendor-mapping/inventory-vendor-mapping.component';
import { VendorDashboardComponent } from './vendor-dashboard/vendor-dashboard.component';
import { VendorOrdersComponent } from './vendor-orders/vendor-orders.component';
import { VendorPartialOrdersComponent } from './vendor-partial-orders/vendor-partial-orders.component';

const routes: Routes = [
    { path: 'dashboard', component: InventoryDashboardComponent, data: { breadcrumb: 'Inventory Dashboard' } },
    { path: 'units', component: InventoryUnitsComponent, data: { breadcrumb: 'Units' } },
    { path: 'items', component: InventoryItemsComponent, data: { breadcrumb: 'Items' } },
    { path: 'items-categories', component: InventoryItemsCategoriesComponent, data: { breadcrumb: 'Item Types' } },
    { path: 'stocks', component: InventoryStocksComponent, data: { breadcrumb: 'Stock Management' } },
    { path: 'movements', component: InventoryMovementsComponent, data: { breadcrumb: 'Stock Movements' } },
    { path: 'purchase-orders', component: InventoryPurchaseOrdersComponent, data: { breadcrumb: 'Purchase Orders' } },
    { path: 'suppliers', component: InventorySuppliersComponent, data: { breadcrumb: 'Suppliers' } },
    { path: 'warehouse', component: InventoryWarehouseComponent, data: { breadcrumb: 'Warehouses' } },
    { path: 'out-of-stock', component: InventoryOutOfStockComponent, data: { breadcrumb: 'Out of Stock Alerts' } },
    { path: 'partial-orders', component: InventoryPartialOrdersComponent, data: { breadcrumb: 'Partial Orders' } },
    { path: 'leftover-orders', component: InventoryLeftoverOrdersComponent, data: { breadcrumb: 'Leftover Orders' } },
    { path: 'vendor-mapping', component: InventoryVendorMappingComponent, data: { breadcrumb: 'Vendor Mapping' } },
    {
        path: 'room-assets',
        loadComponent: () => import('./room-assets/room-assets.component').then(m => m.RoomAssetsComponent),
        data: { breadcrumb: 'Room Assets' }
    },
    {
        path: 'batches',
        loadComponent: () => import('./inventory-batches/inventory-batches.component').then(m => m.InventoryBatchesComponent),
        data: { breadcrumb: 'Stock Batches' }
    },
    { path: 'reports', component: InventoryReportsComponent, data: { breadcrumb: 'Reports' } },
    { path: 'settings', component: InventorySettingsComponent, data: { breadcrumb: 'Settings' } },
    { path: 'vendor-dashboard', component: VendorDashboardComponent, data: { breadcrumb: 'Vendor Dashboard' } },
    { path: 'vendor-orders', component: VendorOrdersComponent, data: { breadcrumb: 'My Orders' } },
    { path: 'vendor-partial-orders', component: VendorPartialOrdersComponent, data: { breadcrumb: 'Partial Orders' } },
    { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class InventoryRoutingModule { }
