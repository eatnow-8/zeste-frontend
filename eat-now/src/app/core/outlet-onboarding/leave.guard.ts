import { CanDeactivateFn } from '@angular/router';
import { Observable } from 'rxjs';

/** Asks the screen whether it may be left (it warns about unsaved input). */
export const leaveGuard: CanDeactivateFn<{ canLeave(): boolean | Observable<boolean> }> = component => component.canLeave();
