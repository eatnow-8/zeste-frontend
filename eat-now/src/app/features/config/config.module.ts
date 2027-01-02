import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { MaterialModule } from '../../material/material.module';
import { SearchFilterDialogComponent } from '../../shared/search-filter-dialog/search-filter-dialog.component';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';
import { SystemConfigComponent } from './system-config/system-config.component';
import { ProductConfigComponent } from './product-config/product-config.component';
import { PaymentConfigComponent } from './payment-config/payment-config.component';
import { PlatformGatewayComponent } from '../finance/platform-gateway/platform-gateway.component';
import { WhatsappConfigComponent } from './whatsapp-config/whatsapp-config.component';
import { BusinessAcknowledgementComponent } from '../../core/business-acknowledgement/business-acknowledgement.component';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';

/**
 * Admin configuration screens. Lazy-loaded from `features/config` so the ~200 kB of
 * settings UI is not part of the initial bundle every user downloads.
 * Guards (authGuard / roleGuard) stay on the parent route in AppRoutingModule.
 */
const routes: Routes = [
  { path: 'system-config', component: SystemConfigComponent, data: { roles: ['CEO'], breadcrumb: 'System' } },
  { path: 'product-config', component: ProductConfigComponent, data: { roles: ['CEO'], permissions: ['PROPERTY', 'COMPLAINTS'], breadcrumb: 'Product' } },
  { path: 'payment-config', component: PaymentConfigComponent, data: { roles: ['CEO'], permissions: ['SETTINGS'], breadcrumb: 'Payments' } },
  { path: 'whatsapp-config', component: WhatsappConfigComponent, data: { roles: ['CEO'], permissions: ['SETTINGS'], breadcrumb: 'WhatsApp' } },
  { path: 'business-acknowledgement', component: BusinessAcknowledgementComponent, data: { roles: ['CEO'], breadcrumb: 'Business Acknowledgement' } },
  { path: '', redirectTo: 'product-config', pathMatch: 'full' }
];

@NgModule({
  declarations: [
    SystemConfigComponent,
    ProductConfigComponent,
    PaymentConfigComponent,
    WhatsappConfigComponent
  ],
  imports: [LiveSearchDirective, 
    CommonModule,
    RouterModule.forChild(routes),
    SharedModule,
    MaterialModule,
    NgxMaterialTimepickerModule,
    SearchFilterDialogComponent,
    PlatformGatewayComponent
  ]
})
export class ConfigModule { }
