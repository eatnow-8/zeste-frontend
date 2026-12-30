import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { roleGuard } from './auth/role.guard';
import { IdlePreloadingStrategy } from './common-library/services/idle-preloading.strategy';
import { HomeComponent } from './home/home.component';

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
    loadChildren: () => import('./features/config/config.module').then(m => m.ConfigModule)
  },
  {
    path: 'features/promotions',
    canActivate: [authGuard],
    canActivateChild: [roleGuard],
    loadChildren: () => import('./features/promotions/promotions.routes').then(m => m.PROMOTIONS_ROUTES)
  },
  { path: 'communication', redirectTo: 'messaging' },
  {
    // not 'communication': that prefix belongs to the server, so a refresh on such a page showed its 401 reply
    path: 'messaging',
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
    path: 'access',
    loadChildren: () => import('./uam/uam.module').then(m => m.UamModule),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['CEO'], permissions: ['USERS'], breadcrumb: 'IAM' }
  },
  // Old in-app links; the frontend path must not start with the API proxy prefix /uam.
  { path: 'uam', redirectTo: 'access', pathMatch: 'prefix' },
  { path: '**', redirectTo: '/core/error/404' }


];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: IdlePreloadingStrategy })],
  exports: [RouterModule]
})
export class AppRoutingModule { }