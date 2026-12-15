import { Injectable } from '@angular/core';
import {
  MatSnackBar,
  MatSnackBarConfig,
  MatSnackBarRef,
  TextOnlySnackBar
} from '@angular/material/snack-bar';
import { ToastComponent, ToastData } from './toast.component';
import { toastConfig } from './toast-config';

const ERROR_WORDS =
  /\b(fail(ed|ure|s)?|error|unable|cannot|can't|could not|couldn't|invalid|denied|expired|not found|missing|rejected|unauthori[sz]ed|forbidden|wrong|not allowed)\b/i;
const SUCCESS_WORDS =
  /\b(success(ful|fully)?|saved|added|created|updated|deleted|removed|verified|sent|copied|installed|uploaded|completed|approved|assigned|activated|submitted|downloaded|exported|generated|refreshed|published|scheduled|done)\b/i;
const WARN_WORDS = /\b(please|required|must|already|limit|exceeds?|warning|coming soon)\b/i;

/**
 * Picks the toast colour for a plain `snackBar.open()` call: an explicit panelClass
 * (`success-snackbar`, `error-snackbar`, ...) wins, otherwise the message wording decides.
 */
export function inferToastType(message: string, panelClass?: string | string[]): ToastData['type'] {
  const classes = (Array.isArray(panelClass) ? panelClass : [panelClass ?? '']).join(' ').toLowerCase();
  if (/error|danger|fail/.test(classes)) return 'ERROR';
  if (/success/.test(classes)) return 'SUCCESS';
  if (/warn/.test(classes)) return 'WARN';
  if (/info/.test(classes)) return 'INFO';

  const text = message || '';
  if (ERROR_WORDS.test(text)) return 'ERROR';
  if (SUCCESS_WORDS.test(text)) return 'SUCCESS';
  if (WARN_WORDS.test(text)) return 'WARN';
  return 'INFO';
}

/**
 * App-wide MatSnackBar (provided in AppModule): every `snackBar.open(message, action, config)`
 * renders the shared ToastComponent, so all screens show the same flash bar
 * (tinted card, coloured left edge, bottom centre, 5 s) without each call being rewritten.
 * `openFromComponent` is untouched, so ApiService / ServerNoticeService keep working as before.
 */
@Injectable()
export class AppSnackBar extends MatSnackBar {
  override open(
    message: string,
    _action = '',
    config?: MatSnackBarConfig
  ): MatSnackBarRef<TextOnlySnackBar> {
    // Position and duration are app-wide (toastConfig); the caller's panelClass only hints the colour.
    const ref = this.openFromComponent(ToastComponent, toastConfig(message, inferToastType(message, config?.panelClass)));
    // Callers only use the shared ref API (dismiss, afterDismissed, onAction).
    return ref as unknown as MatSnackBarRef<TextOnlySnackBar>;
  }
}
