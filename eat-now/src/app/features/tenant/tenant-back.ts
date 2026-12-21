import { Location } from '@angular/common';
import { Router } from '@angular/router';

/** Back goes to the screen the resident came from (Profile, Home, ...); Home only when opened directly. */
export function tenantBack(router: Router, location: Location): void {
  if ((history.state?.navigationId ?? 0) > 1) location.back();
  else router.navigate(['/core/tenant/home']);
}
