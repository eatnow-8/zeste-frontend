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
        data: { roles: ['CEO'], permissions: ['BILLING'], breadcrumb: 'Fee Ledger' }
    },
    {
        path: 'payments',
        component: PaymentManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['BILLING'], breadcrumb: 'Payments' }
    },
    {
        path: 'expenses',
        component: ExpensesManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['BILLING'], breadcrumb: 'Expenses' }
    },
    {
        path: 'subscription-packages',
        component: SubscriptionPackagesComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['SUBSCRIPTION:MANAGE'], breadcrumb: 'Packages' }
    },
    {
        path: 'subscription-billing-history',
        component: SubscriptionBillingHistoryComponent,
        canActivate: [roleGuard],
        data: { permissions: ['SUBSCRIPTION:VIEW', 'SUBSCRIPTION:PAY'], breadcrumb: 'Billing History' }
    },
    {
        path: 'subscription-packages-modal',
        component: SubscriptionPackagesModalComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['SUBSCRIPTION:MANAGE'], breadcrumb: 'Package Details' }
    },
    {
        path: 'subscription-upgrade',
        component: SubscriptionUpgradeComponent,
        canActivate: [roleGuard],
        data: { permissions: ['SUBSCRIPTION:VIEW', 'SUBSCRIPTION:PAY'], breadcrumb: 'My plan' }
    },
    {
        path: 'platform-subscriptions',
        loadComponent: () => import('./platform-subscriptions/platform-subscriptions.component')
            .then(m => m.PlatformSubscriptionsComponent),
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['SUBSCRIPTION:MANAGE'], breadcrumb: 'Platform subscriptions' }
    },
    {
        path: 'plan-payments',
        loadComponent: () => import('./platform-transactions/platform-transactions.component')
            .then(m => m.PlatformTransactionsComponent),
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['SUBSCRIPTION:MANAGE'], breadcrumb: 'Plan payments' }
    },
    {
        path: 'platform-gateway',
        redirectTo: '/features/config/payment-config'
    },
    { path: '', redirectTo: 'payments', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class FinanceRoutingModule { }
