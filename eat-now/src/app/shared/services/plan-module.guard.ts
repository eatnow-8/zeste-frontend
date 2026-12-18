import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { map } from 'rxjs';
import { PlanModulesService } from './plan-modules.service';
import { ServerNoticeService } from '../../common-library/services/server-notice.service';

/** Route data `planModule: 'INVENTORY'`: opens only when the hostel's plan includes that module. */
export const planModuleGuard: CanActivateFn = (route) => {
  const module = route.data['planModule'] as string | undefined;
  const plan = inject(PlanModulesService);
  const router = inject(Router);
  const notice = inject(ServerNoticeService);
  if (!module) return true;
  return plan.load().pipe(map(() => {
    if (plan.has(module)) return true;
    notice.warn('Not on your plan. Upgrade from Plan & billing to use this.');
    return router.createUrlTree(['/core/dashboard']);
  }));
};
