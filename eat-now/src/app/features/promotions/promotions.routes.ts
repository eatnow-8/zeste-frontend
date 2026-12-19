import { Routes } from '@angular/router';

export const PROMOTIONS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./promotions-shell.component').then(m => m.PromotionsShellComponent),
    data: { roles: ['CEO'], breadcrumb: 'Promotions' }
  }
];
