import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { map, of, catchError } from 'rxjs';
import { FeatureService } from '../shared/services/feature.service';

/** Route data `feature: 'VISITORS'`: the page opens only when that module is switched on for the hostel. */
export const featureGuard: CanActivateFn = (route) => {
  const key = route.data['feature'] as string | undefined;
  const features = inject(FeatureService);
  const router = inject(Router);
  if (!key || features.isEnabled(key)) return true;
  // Not loaded yet on a hard refresh: ask once before deciding.
  return features.load().pipe(
    map(() => features.isEnabled(key) || router.createUrlTree(['/core/dashboard'])),
    catchError(() => of(router.createUrlTree(['/core/dashboard'])))
  );
};
