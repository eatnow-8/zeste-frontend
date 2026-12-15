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
      case 'SUCCESS':      return 'bi-check-circle';
      case 'ERROR':        return 'bi-x-circle';
      case 'WARN':         return 'bi-exclamation-triangle';
      case 'INFO':         return 'bi-info-circle';
      case 'NOTIFICATION': return 'bi-bell';
      default:             return 'bi-info-circle';
    }
  }

  /** Closes the toast by dismissing its snack bar reference. */
  dismiss(): void {
    this.snackBarRef.dismiss();
  }
}
