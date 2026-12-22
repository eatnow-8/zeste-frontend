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
import { featureGuard } from '../../auth/feature.guard';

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
        path: 'police-verification',
        loadComponent: () => import('./police-verification/police-verification.component').then(m => m.PoliceVerificationComponent),
        canActivate: [roleGuard],
        data: { roles: ['CEO'], permissions: ['RESIDENTS'], breadcrumb: 'Police verification' }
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
    {
        path: 'payment-history',
        loadComponent: () => import('./tenant-payment-history/tenant-payment-history.component').then(m => m.TenantPaymentHistoryComponent),
        canActivate: [roleGuard],
        data: { roles: ['TENANT'], breadcrumb: 'Payment history' }
    },
    {
        path: 'room-change',
        loadComponent: () => import('./tenant-room-change/tenant-room-change.component').then(m => m.TenantRoomChangeComponent),
        canActivate: [roleGuard],
        data: { roles: ['TENANT'], breadcrumb: 'Change room' }
    },
    {
        path: 'visitors',
        loadComponent: () => import('./tenant-visitors/tenant-visitors.component').then(m => m.TenantVisitorsComponent),
        canActivate: [roleGuard, featureGuard],
        data: { roles: ['TENANT'], feature: 'VISITORS', breadcrumb: 'My Visitors' }
    },
    {
        path: 'mess',
        loadComponent: () => import('./tenant-mess/tenant-mess.component').then(m => m.TenantMessComponent),
        canActivate: [roleGuard, featureGuard],
        data: { roles: ['TENANT'], feature: 'MESS_ATTENDANCE', breadcrumb: 'My Meals' }
    },
    {
        path: 'feedback',
        loadComponent: () => import('./tenant-feedback/tenant-feedback.component').then(m => m.TenantFeedbackComponent),
        canActivate: [roleGuard, featureGuard],
        data: { roles: ['TENANT'], feature: 'FEEDBACK', breadcrumb: 'Feedback' }
    },
    {
        path: 'agreements',
        loadComponent: () => import('./tenant-agreements/tenant-agreements.component').then(m => m.TenantAgreementsComponent),
        canActivate: [roleGuard, featureGuard],
        data: { roles: ['TENANT'], feature: 'AGREEMENTS', breadcrumb: 'My agreements' }
    },
    { path: '', redirectTo: 'management', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class TenantRoutingModule { }
