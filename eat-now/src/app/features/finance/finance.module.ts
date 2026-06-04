import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FinanceRoutingModule } from './finance-routing.module';
import { ScrollingModule } from '@angular/cdk/scrolling';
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
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatMenuModule } from '@angular/material/menu';

// Components
import { PaymentManagementComponent } from './payment-management/payment-management.component';
import { PaymentManagementModalComponent } from './payment-management-modal/payment-management-modal.component';
import { ExpensesManagementComponent } from './expenses-management/expenses-management.component';
import { ExpensesManagementModalComponent } from './expenses-management-modal/expenses-management-modal.component';
import { SubscriptionPackagesComponent } from './subscription-packages/subscription-packages.component';
import { SubscriptionPackagesModalComponent } from './subscription-packages-modal/subscription-packages-modal.component';
import { SubscriptionBillingHistoryComponent } from './subscription-billing-history/subscription-billing-history.component';
import { FeeLedgerComponent } from './fee-ledger/fee-ledger.component';
import { FeePaymentDialogComponent } from './fee-ledger/fee-payment-dialog/fee-payment-dialog.component';
import { SubscriptionUpgradeComponent } from './subscription-upgrade/subscription-upgrade.component';

@NgModule({
    declarations: [
        PaymentManagementComponent,
        PaymentManagementModalComponent,
        ExpensesManagementComponent,
        ExpensesManagementModalComponent,
        SubscriptionPackagesComponent,
        SubscriptionPackagesModalComponent,
        SubscriptionBillingHistoryComponent,
        FeeLedgerComponent,
        FeePaymentDialogComponent,
        SubscriptionUpgradeComponent
    ],
    imports: [
        CommonModule,
        FinanceRoutingModule,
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
        MatChipsModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatSlideToggleModule,
        MatMenuModule,
        ScrollingModule
    ]
})
export class FinanceModule { }
