import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { TenantManagementComponent } from './tenant-management/tenant-management.component';
import { TenantHomeComponent } from './tenant-home/tenant-home.component';
import { TenantProfileComponent } from './tenant-profile/tenant-profile.component';
import { TenantAnnouncementsComponent } from './tenant-announcements/tenant-announcements.component';
import { TenantComplaintsComponent } from './tenant-complaints/tenant-complaints.component';
import { TenantMenuComponent } from './tenant-menu/tenant-menu.component';
import { TenantPayRentComponent } from './tenant-pay-rent/tenant-pay-rent.component';
import { TenantNotificationsComponent } from './tenant-notifications/tenant-notifications.component';
import { roleGuard } from '../../auth/role.guard';

const routes: Routes = [
    {
        path: 'home',
        component: TenantHomeComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'], breadcrumb: 'Home' }
    },
    {
        path: 'profile',
        component: TenantProfileComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'], breadcrumb: 'My Profile' }
    },
    {
        path: 'management',
        component: TenantManagementComponent,
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['RESIDENTS'], breadcrumb: 'Management' }
    },
    {
        path: 'stays',
        loadComponent: () => import('./stays/stays.component').then(m => m.StaysComponent),
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['RESIDENTS'], breadcrumb: 'Check-outs & reservations' }
    },
    {
        path: 'announcements',
        component: TenantAnnouncementsComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'], breadcrumb: 'Announcements' }
    },
    {
        path: 'notifications',
        component: TenantNotificationsComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'], breadcrumb: 'Notifications' }
    },
    {
        path: 'complaints',
        component: TenantComplaintsComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'], breadcrumb: 'Complaints' }
    },
    {
        path: 'menu',
        component: TenantMenuComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'], breadcrumb: 'Menu' }
    },
    {
        path: 'pay-rent',
        component: TenantPayRentComponent,
        canActivate: [roleGuard],
        data: { roles: ['TENANT'], breadcrumb: 'Pay Rent' }
    },
    { path: '', redirectTo: 'management', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class TenantRoutingModule { }
