import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OperationsRoutingModule } from './operations-routing.module';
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

// Components
import { MaintenanceManagementComponent } from './maintenance-management/maintenance-management.component';
import { MaintenanceManagementModalComponent } from './maintenance-management-modal/maintenance-management-modal.component';
import { MaintenanceCategoryComponent } from './maintenance-category/maintenance-category.component';
import { MaintenanceCategoryModalComponent } from './maintenance-category-modal/maintenance-category-modal.component';
import { AnnouncementsComponent } from './announcements/announcements.component';
import { AnnouncementsModalComponent } from './announcements-modal/announcements-modal.component';

@NgModule({
    declarations: [
        MaintenanceManagementComponent,
        MaintenanceManagementModalComponent,
        MaintenanceCategoryComponent,
        MaintenanceCategoryModalComponent,
        AnnouncementsComponent,
        AnnouncementsModalComponent
    ],
    imports: [
        CommonModule,
        OperationsRoutingModule,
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
        MatSlideToggleModule
    ]
})
export class OperationsModule { }
