import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { ReminderChannel, ReminderPreviewRow, ReminderService } from '../../shared/services/reminder.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { trackRow } from '../../common-library/utils/track-by';

/** Dues-reminder setup and a preview of who would be reminded today. Reminders go out daily as in-app notifications; Send now sends today's immediately. */
@Component({
  selector: 'app-reminders',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule, MatSlideToggleModule, EnCommonTableComponent],
  templateUrl: './reminders.component.html',
  styleUrl: './reminders.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RemindersComponent implements OnInit {
  private readonly service = inject(ReminderService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly confirmService = inject(ConfirmService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly channels: { value: ReminderChannel; label: string }[] = [
    { value: 'WHATSAPP', label: 'WhatsApp' }, { value: 'SMS', label: 'SMS' }, { value: 'EMAIL', label: 'E-mail' }
  ];
  open = true;
  enabled = false;
  /** Comma-separated days, as typed. */
  before = '';
  after = '';
  channel: ReminderChannel = 'WHATSAPP';
  template = '';
  rows: ReminderPreviewRow[] = [];
  currentPage = 1;
  pageSize = 10;
  readonly pageSizeOptions = [5, 10, 25];
  readonly tableColumns: TableColumn[] = [
    { key: 'tenantName', header: 'Resident' },
    { key: 'roomNumber', header: 'Room', valueGetter: r => r.roomNumber || '–' },
    { key: 'dueDate', header: 'Due date' },
    { key: 'dueAmount', header: 'Due (₹)', type: 'currency-inr' },
    { key: 'rule', header: 'Rule' },
    { key: 'message', header: 'Message' }
  ];

  get pagedRows(): ReminderPreviewRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.rows.slice(start, start + this.pageSize);
  }

  goToPage(page: number): void { this.currentPage = page; this.cdr.markForCheck(); }

  onPageSizeChange(size: number): void { this.pageSize = size; this.currentPage = 1; this.cdr.markForCheck(); }
  isLoading = false;
  isSaving = false;
  isSending = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Dues reminders', url: '/core/reminders' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.getConfig().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        const c = res.data;
        if (c) {
          this.enabled = c.enabled;
          this.before = c.daysBeforeDue.join(', ');
          this.after = c.daysAfterDue.join(', ');
          this.channel = c.channel;
          this.template = c.template;
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
    this.preview();
  }

  preview(): void {
    this.service.preview().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.currentPage = 1; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.cdr.markForCheck(); }
    });
  }

  /** Days typed as "3, 1"; null when something is not a whole number. */
  static days(text: string): number[] | null {
    const parts = text.split(',').map(s => s.trim()).filter(s => s !== '');
    const nums = parts.map(Number);
    return nums.every(n => Number.isInteger(n)) ? nums : null;
  }

  get error(): string {
    if (RemindersComponent.days(this.before) === null || RemindersComponent.days(this.after) === null) {
      return 'Days must be whole numbers separated by commas, like 3, 1';
    }
    return this.template.trim() ? '' : 'Write the reminder message';
  }

  save(): void {
    const daysBeforeDue = RemindersComponent.days(this.before), daysAfterDue = RemindersComponent.days(this.after);
    if (!daysBeforeDue || !daysAfterDue) return;
    this.isSaving = true;
    this.service.saveConfig({ enabled: this.enabled, daysBeforeDue, daysAfterDue, channel: this.channel, template: this.template })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.isSaving = false;
          if (res.success) {
            this.snack.open('Reminder setup saved', undefined, { duration: 3000 });
            this.load();
          }
          this.cdr.markForCheck();
        },
        error: () => { this.isSaving = false; this.cdr.markForCheck(); }
      });
  }

  sendNow(): void {
    this.confirmService.confirm('Send reminders now', `Send in-app reminders to the ${this.rows.length} resident(s) listed? Anyone already reminded today is skipped.`,
      { confirmText: 'Send now', type: 'warning' }).subscribe(ok => {
      if (!ok) return;
      this.isSending = true;
      this.service.sendNow().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.isSending = false;
          if (res.success) this.snack.open(`${res.data?.sent ?? 0} reminder(s) sent`, undefined, { duration: 3000 });
          this.cdr.markForCheck();
        },
        error: () => { this.isSending = false; this.cdr.markForCheck(); }
      });
    });
  }
}
