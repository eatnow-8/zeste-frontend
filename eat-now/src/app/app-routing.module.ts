import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { roleGuard } from './auth/role.guard';
import { IdlePreloadingStrategy } from './common-library/services/idle-preloading.strategy';
import { HomeComponent } from './home/home.component';
import { SystemConfigComponent } from './features/config/system-config/system-config.component';
import { ProductConfigComponent } from './features/config/product-config/product-config.component';
import { PaymentConfigComponent } from './features/config/payment-config/payment-config.component';
import { WhatsappConfigComponent } from './features/config/whatsapp-config/whatsapp-config.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', loadChildren: () => import('./auth/auth.module').then(m => m.AuthModule), data: { breadcrumb: false } },
  {
    path: 'shared',
    loadChildren: () => import('./shared/shared.module').then(m => m.SharedModule),
    data: { breadcrumb: false } // Not part of app nav
  },
  {
    path: 'auth',
    loadChildren: () => import('./auth/auth.module').then(m => m.AuthModule),
    data: { breadcrumb: false } // Hide login/reset etc.
  },
  {
    path: 'home',
    component: HomeComponent,
    canActivate: [authGuard],
    title: 'Home',
    data: { breadcrumb: 'Dashboard' }
  },
  {
    path: 'core',
    loadChildren: () => import('./core/core.module').then(m => m.CoreModule),
    canActivate: [authGuard],
    data: { breadcrumb: false }
  },
  {
    path: 'features/config',
    canActivate: [authGuard],
    canActivateChild: [roleGuard],
    children: [
      { path: 'system-config', component: SystemConfigComponent, data: { roles: ['CEO'], permissions: ['SETTINGS'], breadcrumb: 'System' } },
      { path: 'product-config', component: ProductConfigComponent, data: { roles: ['CEO'], permissions: ['PROPERTY', 'COMPLAINTS'], breadcrumb: 'Product' } },
      { path: 'payment-config', component: PaymentConfigComponent, data: { roles: ['CEO'], permissions: ['SETTINGS'], breadcrumb: 'Payments' } },
      { path: 'whatsapp-config', component: WhatsappConfigComponent, data: { roles: ['CEO'], permissions: ['SETTINGS'], breadcrumb: 'WhatsApp' } },
      { path: '', redirectTo: 'product-config', pathMatch: 'full' }
    ]
  },
  {
    path: 'communication',
    loadChildren: () => import('./features/communication/communication.module').then(m => m.CommunicationModule),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['CEO'], permissions: ['SETTINGS'], breadcrumb: 'Communication' }
  },
  {
    path: 'notifications',
    loadChildren: () => import('./features/notifications/notifications.module').then(m => m.NotificationsModule),
    canActivate: [authGuard],
    data: { breadcrumb: 'Notifications' }
  },
  {
    path: 'uam',
    loadChildren: () => import('./uam/uam.module').then(m => m.UamModule),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['CEO'], permissions: ['USERS'], breadcrumb: 'IAM' }
  },
  { path: '**', redirectTo: '/core/error/404' }


];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: IdlePreloadingStrategy })],
  exports: [RouterModule]
})
export class AppRoutingModule { }