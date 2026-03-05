import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { ComplaintsManagementComponent } from './complaints-management/complaints-management.component';
import { AnnouncementsComponent } from './announcements/announcements.component';

const routes: Routes = [
    { path: 'complaints', component: ComplaintsManagementComponent, data: { breadcrumb: 'Complaints' } },
    { path: 'announcements', component: AnnouncementsComponent, data: { breadcrumb: 'Announcements' } },
    { path: '', redirectTo: 'complaints', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class OperationsRoutingModule { }
