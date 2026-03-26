import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ConfirmDialogComponent, ConfirmDialogData } from '../confirm-dialog/confirm-dialog.component';

@Injectable({ providedIn: 'root' })
export class ConfirmService {

  constructor(private dialog: MatDialog) {}

  /**
   * Opens a themed confirmation dialog.
   * @returns Observable<boolean> — true if the user confirmed, false if cancelled.
   */
  confirm(
    title: string,
    message: string,
    options?: Partial<Pick<ConfirmDialogData, 'confirmText' | 'cancelText' | 'type'>>
  ): Observable<boolean> {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '360px',
      maxWidth: '95vw',
      panelClass: 'confirm-dialog-panel',
      disableClose: true,
      data: { title, message, ...options } as ConfirmDialogData
    });
    return ref.afterClosed().pipe(map(result => result === true));
  }

  /** Shorthand for a destructive (red) delete confirmation. */
  confirmDelete(itemLabel: string): Observable<boolean> {
    return this.confirm(
      'Confirm Delete',
      `Are you sure you want to delete ${itemLabel}? This action cannot be undone.`,
      { confirmText: 'Delete', type: 'danger' }
    );
  }
}
