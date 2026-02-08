import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { PaymentManagementComponent } from './payment-management/payment-management.component';
import { ExpensesManagementComponent } from './expenses-management/expenses-management.component';
import { ExpensesCategoryComponent } from './expenses-category/expenses-category.component';
import { SubscriptionPackagesComponent } from './subscription-packages/subscription-packages.component';
import { SubscriptionPackagesModalComponent } from './subscription-packages-modal/subscription-packages-modal.component';
import { SubscriptionBillingHistoryComponent } from './subscription-billing-history/subscription-billing-history.component';
import { roleGuard } from '../../auth/role.guard';

const routes: Routes = [
    {
        path: 'payments',
        component: PaymentManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'CEO'] }
    },
    {
        path: 'expenses',
        component: ExpensesManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'CEO'] }
    },
    {
        path: 'expenses-category',
        component: ExpensesCategoryComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'CEO'] }
    },
    {
        path: 'subscription-packages',
        component: SubscriptionPackagesComponent,
        // Open to Tenants and Admins (or no role guard if public to auth users)
        // canActivate: [roleGuard], 
        // data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'] } 
    },
    {
        path: 'subscription-billing-history',
        component: SubscriptionBillingHistoryComponent
    },
    {
        path: 'subscription-packages-modal',
        component: SubscriptionPackagesModalComponent
    },
    { path: '', redirectTo: 'payments', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class FinanceRoutingModule { }
