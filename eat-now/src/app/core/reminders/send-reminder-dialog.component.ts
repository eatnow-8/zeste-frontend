import { InrPipe } from '../../shared/pipes/inr.pipe';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ReminderAudience, ReminderService, ReminderSetup } from '../../shared/services/reminder.service';
import { trackRow } from '../../common-library/utils/track-by';

export interface SendReminderData { setup: ReminderSetup | null; }

/** Local "now" as yyyy-MM-ddTHH:mm, for the date and time input. */
function localNow(plusMinutes = 0): string {
  const d = new Date(Date.now() + plusMinutes * 60000 - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

/** Send a reminder to everyone with unpaid rent or to chosen tenants, now or at a date and time. */
@Component({
  selector: 'app-send-reminder-dialog',
  standalone: true,
  imports: [InrPipe, CommonModule, FormsModule, MatDialogModule],
  templateUrl: './send-reminder-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SendReminderDialogComponent implements OnInit {
  private readonly service = inject(ReminderService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly minWhen = localNow(1);
  message = 'Hi {name}, your rent of Rs {amount} is due on {dueDate}. Please pay on time.';
  who: 'ALL' | 'CHOSEN' = 'ALL';
  when: 'NOW' | 'LATER' = 'NOW';
  scheduledFor = localNow(60);
  audience: ReminderAudience[] = [];
  chosen = new Set<string>();
  search = '';
  loading = true;
  saving = false;

  constructor(private ref: MatDialogRef<SendReminderDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: SendReminderData) {
    if (data.setup) this.message = data.setup.template;
  }

  ngOnInit(): void {
    this.service.audience().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.audience = res.data ?? []; this.loading = false; this.cdr.markForCheck(); },
      error: () => { this.loading = false; this.cdr.markForCheck(); }
    });
  }

  get shown(): ReminderAudience[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.audience.filter(a => a.tenantName.toLowerCase().includes(q) || (a.roomNumber ?? '').toLowerCase().includes(q)) : this.audience;
  }

  get reachable(): number { return this.audience.filter(a => a.canNotify).length; }
  get count(): number { return this.who === 'ALL' ? this.audience.length : this.chosen.size; }
  get allShownChosen(): boolean { return this.shown.length > 0 && this.shown.every(a => this.chosen.has(a.tenantId)); }

  toggle(id: string): void { this.chosen.has(id) ? this.chosen.delete(id) : this.chosen.add(id); }
  toggleShown(): void {
    const all = this.allShownChosen;
    this.shown.forEach(a => all ? this.chosen.delete(a.tenantId) : this.chosen.add(a.tenantId));
  }

  /** A preview with the first tenant's own details, so the owner sees what arrives. */
  get preview(): string {
    const a = (this.who === 'CHOSEN' ? this.audience.find(x => this.chosen.has(x.tenantId)) : null) ?? this.audience[0];
    return a ? this.message.replace('{name}', a.tenantName).replace('{amount}', String(a.dueAmount)).replace('{dueDate}', a.dueDate) : this.message;
  }

  get whenError(): string {
    return this.when === 'LATER' && (!this.scheduledFor || this.scheduledFor < this.minWhen) ? 'Choose a date and time in the future' : '';
  }

  get valid(): boolean {
    return !!this.message.trim() && !this.whenError && (this.who === 'ALL' ? this.audience.length > 0 || this.when === 'LATER' : this.chosen.size > 0);
  }

  send(): void {
    if (!this.valid || this.saving) return;
    this.saving = true;
    this.service.send({
      setupId: this.data.setup?.id ?? null, message: this.message.trim(), allTenants: this.who === 'ALL',
      tenantIds: this.who === 'ALL' ? [] : [...this.chosen], scheduledFor: this.when === 'LATER' ? this.scheduledFor : null
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.saving = false; if (res.success) this.ref.close(true); this.cdr.markForCheck(); },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(): void { this.ref.close(false); }
}
