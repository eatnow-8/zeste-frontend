import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { InventoryRoutingModule } from './inventory-routing.module';
import { SharedModule } from '../../shared/shared.module';
import { MaterialModule } from '../../material/material.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSelectModule } from '@angular/material/select';
import { MatOptionModule } from '@angular/material/core';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';

// Components
import { InventoryDashboardComponent } from './inventory-dashboard/inventory-dashboard.component';
import { InventoryItemsComponent } from './inventory-items/inventory-items.component';
import { InventoryItemsCategoriesComponent } from './inventory-items-categories/inventory-items-categories.component';
import { InventoryItemsCategoriesModalComponent } from './inventory-items-categories-modal/inventory-items-categories-modal.component';
import { InventoryItemsModalComponent } from './inventory-items-modal/inventory-items-modal.component';
import { InventoryMovementsComponent } from './inventory-movements/inventory-movements.component';
import { InventoryMovementsModalComponent } from './inventory-movements-modal/inventory-movements-modal.component';
import { InventoryPurchaseOrdersComponent } from './inventory-purchase-orders/inventory-purchase-orders.component';
import { InventoryPurchaseOrdersModalComponent } from './inventory-purchase-orders-modal/inventory-purchase-orders-modal.component';
import { InventoryReportsComponent } from './inventory-reports/inventory-reports.component';
import { InventorySettingsComponent } from './inventory-settings/inventory-settings.component';
import { InventoryStocksComponent } from './inventory-stocks/inventory-stocks.component';
import { InventoryStocksModalComponent } from './inventory-stocks-modal/inventory-stocks-modal.component';
import { InventorySuppliersComponent } from './inventory-suppliers/inventory-suppliers.component';
import { InventorySuppliersModalComponent } from './inventory-suppliers-modal/inventory-suppliers-modal.component';
import { InventoryUnitsComponent } from './inventory-units/inventory-units.component';
import { InventoryUnitsPopupComponent } from './inventory-units-popup/inventory-units-popup.component';
import { InventoryWarehouseComponent } from './inventory-warehouse/inventory-warehouse.component';
import { InventoryWarehouseModalComponent } from './inventory-warehouse-modal/inventory-warehouse-modal.component';
import { InventoryOutOfStockComponent } from './inventory-out-of-stock/inventory-out-of-stock.component';
import { InventoryPartialOrdersComponent } from './inventory-partial-orders/inventory-partial-orders.component';
import { InventoryLeftoverOrdersComponent } from './inventory-leftover-orders/inventory-leftover-orders.component';
import { InventoryVendorMappingComponent } from './inventory-vendor-mapping/inventory-vendor-mapping.component';
import { VendorDashboardComponent } from './vendor-dashboard/vendor-dashboard.component';
import { VendorOrdersComponent } from './vendor-orders/vendor-orders.component';
import { VendorPartialOrdersComponent } from './vendor-partial-orders/vendor-partial-orders.component';
import { LoadErrorComponent } from './load-error/load-error.component';

@NgModule({
    declarations: [
        InventoryDashboardComponent,
        InventoryItemsComponent,
        InventoryItemsCategoriesComponent,
        InventoryItemsCategoriesModalComponent,
        InventoryItemsModalComponent,
        InventoryMovementsComponent,
        InventoryMovementsModalComponent,
        InventoryPurchaseOrdersComponent,
        InventoryPurchaseOrdersModalComponent,
        InventoryReportsComponent,
        InventorySettingsComponent,
        InventoryStocksComponent,
        InventoryStocksModalComponent,
        InventorySuppliersComponent,
        InventorySuppliersModalComponent,
        InventoryUnitsComponent,
        InventoryUnitsPopupComponent,
        InventoryWarehouseComponent,
        InventoryWarehouseModalComponent,
        InventoryOutOfStockComponent,
        InventoryPartialOrdersComponent,
        InventoryLeftoverOrdersComponent,
        InventoryVendorMappingComponent,
        VendorDashboardComponent,
        VendorOrdersComponent,
        VendorPartialOrdersComponent,
        LoadErrorComponent
    ],
    imports: [
        CommonModule,
        InventoryRoutingModule,
        SharedModule,
        MaterialModule,
        FormsModule,
        ReactiveFormsModule,
        MatCardModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatIconModule,
        MatDialogModule,
        MatSelectModule,
        MatOptionModule,
        MatPaginatorModule,
        MatTableModule,
        MatSortModule,
        BaseChartDirective,
        ScrollingModule
    ],
    providers: [provideCharts(withDefaultRegisterables())]
})
export class InventoryModule { }
