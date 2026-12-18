import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ReminderService, ReminderSetup } from '../../shared/services/reminder.service';

const DEFAULT_TEMPLATE = 'Hi {name}, your rent of Rs {amount} is due on {dueDate}. Please pay on time.';

/** Parses "3, 1" into [3, 1]; null when something is not a whole number. */
export function parseDays(text: string): number[] | null {
  const parts = text.split(/[,\s]+/).filter(Boolean);
  const days = parts.map(Number);
  return days.every(d => Number.isInteger(d)) ? days : null;
}

/** Create or edit a reminder setup: a name, a message, and optionally the days the daily job sends it. */
@Component({
  selector: 'app-reminder-setup-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatChipsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSlideToggleModule],
  templateUrl: './reminder-setup-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReminderSetupDialogComponent {
  private readonly service = inject(ReminderService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  name = '';
  enabled = false;
  before = '3, 1';
  after = '1, 3, 7';
  template = DEFAULT_TEMPLATE;
  saving = false;

  constructor(private ref: MatDialogRef<ReminderSetupDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: ReminderSetup | null) {
    if (data) {
      this.name = data.name ?? '';
      this.enabled = data.enabled;
      this.before = data.daysBeforeDue.join(', ');
      this.after = data.daysAfterDue.join(', ');
      this.template = data.template;
    }
  }

  get daysError(): string {
    const b = parseDays(this.before);
    const a = parseDays(this.after);
    if (!b || !a) return 'Type whole numbers separated by commas, for example 3, 1';
    if (b.some(d => d < 1 || d > 30)) return 'Days before the due date: 1 to 30';
    if (a.some(d => d < 1 || d > 90)) return 'Days after the due date: 1 to 90';
    if (this.enabled && !b.length && !a.length) return 'Add at least one day, or switch automatic reminders off';
    return '';
  }

  get valid(): boolean { return !!this.name.trim() && !!this.template.trim() && !this.daysError; }

  insert(token: string): void { this.template = (this.template + ' ' + token).trim(); }

  save(): void {
    if (!this.valid || this.saving) return;
    this.saving = true;
    this.service.saveSetup({
      ...(this.data?.id ? { id: this.data.id } : {}),
      name: this.name.trim(), enabled: this.enabled,
      daysBeforeDue: parseDays(this.before) ?? [], daysAfterDue: parseDays(this.after) ?? [], template: this.template.trim()
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.saving = false; if (res.success) this.ref.close(true); this.cdr.markForCheck(); },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(): void { this.ref.close(false); }
}
