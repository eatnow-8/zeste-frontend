import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { map, of, catchError } from 'rxjs';
import { FeatureService } from '../shared/services/feature.service';
import { LoginService } from './login.service';

/** Route data `feature: 'VISITORS'`: the page opens only when that module is switched on for the hostel. */
export const featureGuard: CanActivateFn = (route) => {
  const key = route.data['feature'] as string | undefined;
  const features = inject(FeatureService);
  const router = inject(Router);
  const login = inject(LoginService);
  const snack = inject(MatSnackBar);
  if (!key || features.isEnabled(key)) return true;
  // A tenant must not land on the owner dashboard (its calls 403); send them home with a reason.
  const off = () => {
    if (login.hasAnyRole(['TENANT'])) {
      snack.open('This is not available for your hostel.', 'Close', { duration: 4000 });
      return router.createUrlTree(['/core/tenant/home']);
    }
    return router.createUrlTree(['/core/dashboard']);
  };
  // Not loaded yet on a hard refresh: ask once before deciding.
  return features.load().pipe(
    map(() => features.isEnabled(key) || off()),
    catchError(() => of(off()))
  );
};
