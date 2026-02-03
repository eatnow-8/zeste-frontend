import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { MaintenanceManagementComponent } from './maintenance-management/maintenance-management.component';
import { MaintenanceCategoryComponent } from './maintenance-category/maintenance-category.component';
import { AnnouncementsComponent } from './announcements/announcements.component';

const routes: Routes = [
    { path: 'maintenance', component: MaintenanceManagementComponent },
    { path: 'maintenance-category', component: MaintenanceCategoryComponent },
    { path: 'announcements', component: AnnouncementsComponent },
    { path: '', redirectTo: 'maintenance', pathMatch: 'full' }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class OperationsRoutingModule { }
