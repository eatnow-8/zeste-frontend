import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { ReminderSend, ReminderService, ReminderSetup } from '../../shared/services/reminder.service';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { ReminderSetupDialogComponent } from './reminder-setup-dialog.component';
import { SendReminderDialogComponent } from './send-reminder-dialog.component';
import { filterRows } from '../../common-library/utils/search';

/** Dues reminders: saved setups, and the reminders sent by hand or scheduled. Everything arrives as an in-app notification. */
@Component({
  selector: 'app-reminders',
  standalone: true,
  imports: [CommonModule, MatButtonToggleModule, MatCardModule, MatIconModule, EnCommonTableComponent],
  templateUrl: './reminders.component.html',
  styleUrl: './reminders.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RemindersComponent implements OnInit {
  private readonly service = inject(ReminderService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly confirmService = inject(ConfirmService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('setupActionsTpl', { static: true }) setupActionsTpl!: TemplateRef<unknown>;
  @ViewChild('sendActionsTpl', { static: true }) sendActionsTpl!: TemplateRef<unknown>;

  tab: 'setups' | 'sent' = 'setups';
  setups: ReminderSetup[] = [];
  sends: ReminderSend[] = [];
  isLoading = false;
  busyId: string | null = null;
  pageSize = 10;
  readonly pageSizeOptions = [5, 10, 25];
  setupPage = 1;
  sendPage = 1;

  setupColumns: TableColumn[] = [];
  sendColumns: TableColumn[] = [];

  ngOnInit(): void {
    this.setupColumns = [
      { key: 'name', header: 'Setup', type: 'text', cssClass: 'f-14-m' },
      { key: 'template', header: 'Message', type: 'text', truncate: true },
      { key: 'rules', header: 'Automatic', type: 'text', valueGetter: (s: ReminderSetup) => this.rules(s) },
      { key: 'actions', header: 'Actions', type: 'template', cellTemplate: this.setupActionsTpl, showInMobile: false }
    ];
    this.sendColumns = [
      { key: 'message', header: 'Message', type: 'text', truncate: true },
      { key: 'to', header: 'To', type: 'text', valueGetter: (r: ReminderSend) => r.allTenants ? 'Everyone with unpaid rent' : r.tenantIds.length + ' chosen tenant(s)' },
      { key: 'when', header: 'When', type: 'text', valueGetter: (r: ReminderSend) => this.when(r) },
      { key: 'status', header: 'Status', type: 'status', valueGetter: (r: ReminderSend) => this.statusLabel(r),
        statusClassMap: { Sent: 'status-active', Scheduled: 'status-pending', Cancelled: 'status-inactive', Sending: 'status-pending' } },
      { key: 'result', header: 'Result', type: 'text', valueGetter: (r: ReminderSend) => this.result(r) },
      { key: 'actions', header: 'Actions', type: 'template', cellTemplate: this.sendActionsTpl, showInMobile: false }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Dues reminders', url: '/core/reminders' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.setups().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.setups = res.data ?? []; this.cdr.markForCheck(); },
      error: () => { this.setups = []; this.cdr.markForCheck(); }
    });
    this.service.sends().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.sends = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.sends = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  search = '';
  get filteredSetups() { return filterRows(this.setups, this.search); }
  get filteredSends() { return filterRows(this.sends, this.search); }
  get pagedSetups(): ReminderSetup[] { const i = (this.setupPage - 1) * this.pageSize; return this.filteredSetups.slice(i, i + this.pageSize); }
  get pagedSends(): ReminderSend[] { const i = (this.sendPage - 1) * this.pageSize; return this.filteredSends.slice(i, i + this.pageSize); }

  rules(s: ReminderSetup): string {
    if (!s.enabled) return 'Off';
    const parts: string[] = [];
    if (s.daysBeforeDue.length) parts.push(s.daysBeforeDue.join(', ') + ' days before');
    if (s.daysAfterDue.length) parts.push(s.daysAfterDue.join(', ') + ' days after');
    return parts.join(' · ');
  }

  statusLabel(r: ReminderSend): string { return r.status.charAt(0) + r.status.slice(1).toLowerCase(); }

  when(r: ReminderSend): string {
    const t = r.status === 'SENT' ? r.sentAt : r.scheduledFor;
    return t ? t.replace('T', ' ').slice(0, 16) : '–';
  }

  result(r: ReminderSend): string {
    if (r.status !== 'SENT') return '–';
    return r.sentCount + ' sent' + (r.skippedCount ? ', ' + r.skippedCount + ' without a login' : '');
  }

  setTab(tab: 'setups' | 'sent'): void { this.tab = tab; this.cdr.markForCheck(); }

  createSetup(): void { this.editSetup(null); }

  editSetup(s: ReminderSetup | null): void {
    this.dialog.open(ReminderSetupDialogComponent, { ...SIDE_PANEL_CONFIG, data: s })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => {
        if (saved) { this.snack.open('Reminder setup saved', undefined, { duration: 3000 }); this.load(); }
      });
  }

  deleteSetup(s: ReminderSetup): void {
    if (!s.id) return;
    const id = s.id;
    this.confirmService.confirmDelete(s.name).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => {
      if (!ok) return;
      this.service.deleteSetup(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
        if (res.success) { this.snack.open('Setup deleted', undefined, { duration: 3000 }); this.load(); }
      });
    });
  }

  /** From a setup row (its message pre-filled) or, with no setup, from the header button. */
  sendReminder(setup: ReminderSetup | null): void {
    this.dialog.open(SendReminderDialogComponent, { ...SIDE_PANEL_CONFIG, data: { setup } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(done => {
        if (done) { this.snack.open('Done: see Sent and scheduled', undefined, { duration: 3000 }); this.tab = 'sent'; this.load(); }
      });
  }

  resend(r: ReminderSend): void {
    this.busyId = r.id;
    this.service.resend(r.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.busyId = null;
        if (res.success) { this.snack.open(res.message || 'Sent again', undefined, { duration: 3000 }); this.load(); }
        this.cdr.markForCheck();
      },
      error: () => { this.busyId = null; this.cdr.markForCheck(); }
    });
  }

  cancel(r: ReminderSend): void {
    this.confirmService.confirm('Cancel reminder', 'This reminder will not be sent.', { confirmText: 'Cancel reminder', type: 'warning' })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => {
        if (!ok) return;
        this.service.cancel(r.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
          if (res.success) { this.snack.open('Reminder cancelled', undefined, { duration: 3000 }); }
          this.load();
        });
      });
  }
}
