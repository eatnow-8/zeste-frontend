import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { TenantManagementComponent } from './tenant-management/tenant-management.component';
import { TenantAnnouncementsComponent } from './tenant-announcements/tenant-announcements.component';
import { TenantComplaintsComponent } from './tenant-complaints/tenant-complaints.component';
import { TenantMenuComponent } from './tenant-menu/tenant-menu.component';
import { TenantPayRentComponent } from './tenant-pay-rent/tenant-pay-rent.component';
import { roleGuard } from '../../auth/role.guard';

const routes: Routes = [
    {
        path: 'management',
        component: TenantManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'SUPER_ADMIN', 'PROPERTY_MANAGER', 'CEO'] }
    },
    {
        path: 'announcements',
        component: TenantAnnouncementsComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'] }
    },
    {
        path: 'complaints',
        component: TenantComplaintsComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'] }
    },
    {
        path: 'menu',
        component: TenantMenuComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'] }
    },
    {
        path: 'pay-rent',
        component: TenantPayRentComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT'] }
    },
    { path: '', redirectTo: 'management', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class TenantRoutingModule { }
