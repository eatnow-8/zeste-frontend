import { HttpContextToken } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';
import { ToastComponent, ToastData } from '../../shared/toast/toast.component';

/**
 * Mark a request as background/optional: its failures are not announced to the user.
 * `this.http.post(url, body, { context: new HttpContext().set(SILENT_REQUEST, true) })`
 */
export const SILENT_REQUEST = new HttpContextToken<boolean>(() => false);

/** How long after a server message a generic client-side error toast is suppressed. */
const GENERIC_SUPPRESS_MS = 2500;

/**
 * Shows messages that come from the backend (business-rule refusals such as
 * "Your plan allows 30 beds", plan-upgrade prompts, rate limits).
 *
 * The backend returns business errors as HTTP 200 with `success:false` and a
 * specific message. Many screens follow up with their own generic toast
 * ("Error saving"), which would replace the useful one; `shouldSuppressGeneric`
 * lets ApiService drop that follow-up.
 */
@Injectable({ providedIn: 'root' })
export class ServerNoticeService {
    private lastServerErrorAt = 0;

    constructor(private snackBar: MatSnackBar) { }

    /** Show a backend-provided error message. */
    error(message: string, duration = 5000): void {
        this.lastServerErrorAt = Date.now();
        this.open({ message, type: 'ERROR', duration });
    }

    /** Show a backend-provided warning (plan limits, rate limits). */
    warn(message: string, duration = 6000): void {
        this.lastServerErrorAt = Date.now();
        this.open({ message, type: 'WARN', duration });
    }

    /** True when a server message was just shown and a generic error toast should not replace it. */
    shouldSuppressGeneric(): boolean {
        return Date.now() - this.lastServerErrorAt < GENERIC_SUPPRESS_MS;
    }

    private open(data: ToastData): void {
        const config = new MatSnackBarConfig<ToastData>();
        config.politeness = 'assertive';
        config.duration = data.duration;
        config.horizontalPosition = 'right';
        config.verticalPosition = 'bottom';
        config.panelClass = ['zeste-toast-panel'];
        config.data = data;
        this.snackBar.openFromComponent(ToastComponent, config);
    }
}
