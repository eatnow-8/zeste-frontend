import { Component, Inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info' | 'success';
  icon?: string;
  iconType?: 'bi' | 'mat';
}

@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss'
})
export class ConfirmDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData
  ) {}

  get confirmText(): string { return this.data.confirmText ?? 'Confirm'; }
  get cancelText(): string  { return this.data.cancelText  ?? 'Cancel';  }
  get type(): string        { return this.data.type        ?? 'danger';  }

  get icon(): string {
    if (this.data.icon) return this.data.icon;
    switch (this.type) {
      case 'warning': return 'bi-exclamation-triangle';
      case 'info':    return 'bi-info-circle';
      case 'success': return 'bi-check-circle';
      default:        return 'bi-trash3';
    }
  }

  onConfirm(): void { this.dialogRef.close(true);  }
  onCancel(): void  { this.dialogRef.close(false); }
}
