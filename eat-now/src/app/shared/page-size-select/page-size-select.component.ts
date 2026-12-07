import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { NgFor } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

/**
 * "Rows per page" picker for the hand-built table footers (Angular Material select).
 * Usage: <app-page-size-select [pageSize]="pageSize" [options]="pageSizeOptions" (pageSizeChange)="onPageSizeChange($event)">
 */
@Component({
  selector: 'app-page-size-select',
  standalone: true,
  imports: [NgFor, MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic" class="mat-compact-select page-size-select">
      <mat-select [value]="pageSize" (selectionChange)="onSelect($event.value)"
        [disabled]="disabled" aria-label="Rows per page" panelClass="mat-compact-select-panel">
        <mat-option *ngFor="let size of options" [value]="size">{{ size }}</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  styles: [':host { display: inline-flex; }'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageSizeSelectComponent {
  @Input() pageSize: number | null | undefined = 10;
  @Input() options: readonly number[] = [5, 10, 25, 50];
  @Input() disabled = false;
  /** Emits the chosen size as a number. */
  @Output() readonly pageSizeChange = new EventEmitter<number>();

  onSelect(value: unknown): void {
    const size = Number(value);
    if (size > 0) {
      this.pageSizeChange.emit(size);
    }
  }
}
