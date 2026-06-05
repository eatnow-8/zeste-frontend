import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { PaymentManagementComponent } from './payment-management/payment-management.component';
import { ExpensesManagementComponent } from './expenses-management/expenses-management.component';
import { SubscriptionPackagesComponent } from './subscription-packages/subscription-packages.component';
import { SubscriptionPackagesModalComponent } from './subscription-packages-modal/subscription-packages-modal.component';
import { SubscriptionBillingHistoryComponent } from './subscription-billing-history/subscription-billing-history.component';
import { SubscriptionUpgradeComponent } from './subscription-upgrade/subscription-upgrade.component';
import { FeeLedgerComponent } from './fee-ledger/fee-ledger.component';
import { roleGuard } from '../../auth/role.guard';

const routes: Routes = [
    {
        path: 'fee-ledger',
        component: FeeLedgerComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'CEO'], breadcrumb: 'Fee Ledger' }
    },
    {
        path: 'payments',
        component: PaymentManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'CEO'], breadcrumb: 'Payments' }
    },
    {
        path: 'expenses',
        component: ExpensesManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'CEO'], breadcrumb: 'Expenses' }
    },
    {
        path: 'subscription-packages',
        component: SubscriptionPackagesComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO'], breadcrumb: 'Packages' }
    },
    {
        path: 'subscription-billing-history',
        component: SubscriptionBillingHistoryComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO', 'ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'], breadcrumb: 'Billing History' }
    },
    {
        path: 'subscription-packages-modal',
        component: SubscriptionPackagesModalComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO'], breadcrumb: 'Package Details' }
    },
    {
        path: 'subscription-upgrade',
        component: SubscriptionUpgradeComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'], breadcrumb: 'Upgrade Plan' }
    },
    { path: '', redirectTo: 'payments', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class FinanceRoutingModule { }
