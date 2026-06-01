import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationsRoutingModule } from './notifications-routing.module';
import { NotificationsPageComponent } from './notifications-page.component';
import { MaterialModule } from '../../material/material.module';

@NgModule({
  declarations: [NotificationsPageComponent],
  imports: [
    CommonModule,
    NotificationsRoutingModule,
    MaterialModule
  ]
})
export class NotificationsModule {}
