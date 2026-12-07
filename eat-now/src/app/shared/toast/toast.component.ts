import { Component, Inject, ChangeDetectionStrategy } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';
import { CommonModule } from '@angular/common';

export interface ToastData {
  message: string;
  type: 'SUCCESS' | 'ERROR' | 'WARN' | 'INFO' | 'NOTIFICATION';
  duration: number;
}

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ToastComponent {
  constructor(
    @Inject(MAT_SNACK_BAR_DATA) public data: ToastData,
    public snackBarRef: MatSnackBarRef<ToastComponent>
  ) {}

  /**
   * Length of the progress-bar countdown in ms, or null for a sticky toast (bar stays full).
   * The bar is animated in CSS: a JS interval here re-ran app-wide change detection every 30 ms.
   */
  get countdownMs(): number | null {
    return this.data.duration > 0 ? this.data.duration : null;
  }

  /** Returns the human-readable label for the current toast type. */
  get typeLabel(): string {
    switch (this.data.type) {
      case 'SUCCESS':      return 'Success';
      case 'ERROR':        return 'Error';
      case 'WARN':         return 'Warning';
      case 'INFO':         return 'Info';
      case 'NOTIFICATION': return 'Notification';
      default:             return '';
    }
  }

  /** Returns the Bootstrap Icons class name corresponding to the current toast type. */
  get icon(): string {
    switch (this.data.type) {
      case 'SUCCESS':      return 'bi-check-circle-fill';
      case 'ERROR':        return 'bi-x-circle-fill';
      case 'WARN':         return 'bi-exclamation-triangle-fill';
      case 'INFO':         return 'bi-info-circle-fill';
      case 'NOTIFICATION': return 'bi-bell-fill';
      default:             return 'bi-info-circle-fill';
    }
  }

  /** Closes the toast by dismissing its snack bar reference. */
  dismiss(): void {
    this.snackBarRef.dismiss();
  }
}
