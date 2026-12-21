import { ConfirmService } from '../../../shared/services/confirm.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipInputEvent, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NgxMaterialTimepickerModule, NgxMaterialTimepickerTheme } from 'ngx-material-timepicker';
import { ReportService, ScheduledReport } from '../../../shared/services/report.service';
import { trackRow } from '../../../common-library/utils/track-by';

export interface ScheduleDialogData {
  /** Default schedule name, e.g. the report type. */
  name: string;
  /** The report settings to run on schedule (no dates: the server fills them in each run). */
  config: Record<string, any>;
}

const MAX_RECIPIENTS = 15;

/** "Schedule e-mail" popup of the Reports screen: when, who and what to send. */
@Component({
  selector: 'app-schedule-dialog',
  standalone: true,
  templateUrl: './schedule-dialog.component.html',
  styleUrl: './schedule-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, FormsModule, MatButtonModule, MatButtonToggleModule, MatChipsModule,
    MatFormFieldModule, MatIconModule, MatInputModule, MatTooltipModule, NgxMaterialTimepickerModule
  ]
})
export class ScheduleDialogComponent implements OnInit {
  private readonly confirmService = inject(ConfirmService);
  readonly trackRow = trackRow;
  readonly maxRecipients = MAX_RECIPIENTS;
  readonly separatorKeys = [13, 188]; // Enter, comma
  readonly frequencies: { v: ScheduledReport['frequency']; l: string }[] = [
    { v: 'ONCE', l: 'Once' }, { v: 'DAILY', l: 'Daily' }, { v: 'WEEKLY', l: 'Weekly' }, { v: 'MONTHLY', l: 'Monthly' }
  ];
  readonly weekDays = [
    { v: 1, l: 'Mon' }, { v: 2, l: 'Tue' }, { v: 3, l: 'Wed' }, { v: 4, l: 'Thu' },
    { v: 5, l: 'Fri' }, { v: 6, l: 'Sat' }, { v: 7, l: 'Sun' }
  ];

  /** Clock picker colours, same as the Menu Schedule screen. */
  readonly timeTheme: NgxMaterialTimepickerTheme = {
    container: { bodyBackgroundColor: '#fff', buttonColor: '#0F766E' },
    dial: { dialBackgroundColor: '#0F766E' },
    clockFace: { clockFaceBackgroundColor: '#F1F5F9', clockHandColor: '#0F766E', clockFaceTimeInactiveColor: '#64748B' }
  };

  schedules: ScheduledReport[] = [];
  schedId: string | undefined;
  name: string;
  frequency: ScheduledReport['frequency'] = 'WEEKLY';
  dayOfWeek = 1;
  dayOfMonth = 1;
  time = '';
  format: 'XLSX' | 'PDF' = 'XLSX';
  mode: 'WHOLE' | 'NEW_ONLY' = 'WHOLE';
  emails: string[] = [];
  isSaving = false;

  private readonly destroyRef = inject(DestroyRef);

  /** Show the clock to the right of the field instead of centred (the library only centres it). */
  placeBeside(field: HTMLElement, tries = 0): void {
    const box = document.querySelector<HTMLElement>('ngx-material-timepicker-container .timepicker');
    if (!box || !box.offsetHeight) {
      if (tries < 30) requestAnimationFrame(() => this.placeBeside(field, tries + 1));
      return;
    }
    const r = (field.closest('mat-form-field') ?? field).getBoundingClientRect();
    const top = Math.max(8, Math.min(r.top - 60, window.innerHeight - box.offsetHeight - 8));
    box.style.setProperty('position', 'fixed', 'important');
    box.style.setProperty('left', `${r.right + 12}px`, 'important');
    box.style.setProperty('top', `${top}px`, 'important');
  }

  constructor(
    private dialogRef: MatDialogRef<ScheduleDialogComponent>,
    @Inject(MAT_DIALOG_DATA) private data: ScheduleDialogData,
    private reportService: ReportService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {
    this.name = data.name;
  }

  ngOnInit(): void {
    this.loadSchedules();
  }

  /** One-line summary, e.g. "Every Monday at 08:00 IST as Excel". */
  get summary(): string {
    const when = this.frequency === 'WEEKLY' ? `Every ${this.weekDays[this.dayOfWeek - 1].l}`
      : this.frequency === 'MONTHLY' ? `On day ${this.dayOfMonth} of every month`
      : this.frequency === 'DAILY' ? 'Every day' : 'Once';
    return `${when} at ${this.time || '--:--'} IST as ${this.format === 'PDF' ? 'PDF' : 'Excel'}`;
  }

  addEmail(event: MatChipInputEvent): void {
    for (const raw of (event.value || '').split(/[,;\s]+/)) {
      const email = raw.trim();
      if (!email) continue;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        this.notify(`Not a valid e-mail address: ${email}`);
        break;
      }
      if (this.emails.length >= MAX_RECIPIENTS) {
        this.notify(`At most ${MAX_RECIPIENTS} e-mail addresses.`);
        break;
      }
      if (!this.emails.includes(email)) this.emails = [...this.emails, email];
    }
    event.chipInput.clear();
  }

  /** The Add button: commit whatever is typed in the box. */
  addPending(input: HTMLInputElement, refocus = true): void {
    this.addEmail({ value: input.value, chipInput: { clear: () => (input.value = '') } } as unknown as MatChipInputEvent);
    if (refocus) input.focus();
  }

  removeEmail(email: string): void {
    this.emails = this.emails.filter(e => e !== email);
  }

  save(sendNow = false): void {
    if (!this.emails.length) {
      this.notify('Add at least one e-mail address.');
      return;
    }
    if (!this.time) {
      this.notify('Pick the time to send at.');
      return;
    }
    this.isSaving = true;
    this.reportService.saveSchedule({
      id: this.schedId,
      name: this.name.trim() || this.data.name,
      config: { ...this.data.config, format: this.format },
      frequency: this.frequency,
      dayOfWeek: this.frequency === 'WEEKLY' ? this.dayOfWeek : undefined,
      dayOfMonth: this.frequency === 'MONTHLY' ? this.dayOfMonth : undefined,
      time: this.time,
      recipients: this.emails,
      sendMode: this.mode,
      active: true
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (!res?.success) { this.cdr.markForCheck(); return; }
        this.schedId = res.data.id;
        this.notify('Schedule saved.');
        if (sendNow && res.data.id) {
          this.reportService.runScheduleNow(res.data.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(run => {
            if (run?.success) this.notify(run.data.lastStatus || 'Sent.');
            this.dialogRef.close(true);
          });
        } else {
          this.dialogRef.close(true);
        }
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  deleteSchedule(s: ScheduledReport): void {
    if (!s.id) return;
    const id = s.id;
    this.confirmService.confirmDelete('this schedule').pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => {
      if (!ok) return;
      this.reportService.deleteSchedule(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
        if (res?.success) {
          if (this.schedId === id) this.schedId = undefined;
          this.loadSchedules();
        }
      });
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  private loadSchedules(): void {
    this.reportService.listSchedules().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.schedules = res?.data ?? [];
      this.cdr.markForCheck();
    });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
  }
}
