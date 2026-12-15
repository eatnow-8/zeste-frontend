import { MatSnackBarConfig } from '@angular/material/snack-bar';
import { ToastData } from './toast.component';

/** Every toast in the app stays on screen this long (the user can close it sooner with ×). */
export const TOAST_DURATION_MS = 5_000;

/**
 * The one snack-bar config for ToastComponent: centred at the bottom, wide flash-bar panel,
 * 5 s on screen. Used by ApiService, ServerNoticeService and AppSnackBar so all toasts match.
 */
export function toastConfig(message: string, type: ToastData['type']): MatSnackBarConfig<ToastData> {
  return {
    duration: TOAST_DURATION_MS,
    politeness: type === 'ERROR' || type === 'WARN' ? 'assertive' : 'polite',
    horizontalPosition: 'center',
    verticalPosition: 'bottom',
    panelClass: ['zeste-toast-panel'],
    data: { message, type, duration: TOAST_DURATION_MS }
  };
}
