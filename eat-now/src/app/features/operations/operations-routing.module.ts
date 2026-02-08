import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { MaintenanceManagementComponent } from './maintenance-management/maintenance-management.component';
import { AnnouncementsComponent } from './announcements/announcements.component';

const routes: Routes = [
    { path: 'maintenance', component: MaintenanceManagementComponent },
    { path: 'announcements', component: AnnouncementsComponent },
    { path: '', redirectTo: 'maintenance', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class OperationsRoutingModule { }
