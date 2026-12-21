import { HumanizePipe } from '../../shared/pipes/humanize.pipe';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedModule } from '../../shared/shared.module';
import { MaterialModule } from '../../material/material.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TenantRoutingModule } from './tenant-routing.module';

// Components
import { TenantManagementComponent } from './tenant-management/tenant-management.component';
import { TenantManagementModalComponent } from './tenant-management-modal/tenant-management-modal.component';
import { PromoSlotComponent } from '../../shared/promo-host/promo-slot.component';
import { TenantHomeComponent } from './tenant-home/tenant-home.component';
import { TenantProfileComponent } from './tenant-profile/tenant-profile.component';
import { TenantAnnouncementsComponent } from './tenant-announcements/tenant-announcements.component';
import { TenantComplaintsComponent } from './tenant-complaints/tenant-complaints.component';
import { TenantNotificationsComponent } from './tenant-notifications/tenant-notifications.component';
import { TenantMenuComponent } from './tenant-menu/tenant-menu.component';
import { PaymentRowComponent } from './payment-row/payment-row.component';
import { TenantPayRentComponent } from './tenant-pay-rent/tenant-pay-rent.component';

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

@NgModule({
    declarations: [
        TenantHomeComponent,
        TenantProfileComponent,
        TenantAnnouncementsComponent,
        TenantComplaintsComponent,
        TenantMenuComponent,
        TenantNotificationsComponent,
        TenantPayRentComponent
    ],
    imports: [
        HumanizePipe,
        PromoSlotComponent,
        PaymentRowComponent,
        CommonModule,
        TenantRoutingModule,
        SharedModule,
        MaterialModule,
        FormsModule,
        ReactiveFormsModule,
        TenantManagementComponent,
        TenantManagementModalComponent,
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
        MatNativeDateModule
    ]
})
export class TenantModule { }
