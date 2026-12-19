import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';
import { SIDE_PANEL_CONFIG, TIMEPICKER_THEME, placeTimepickerBeside, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { PromotionsAdminService } from './promotions-admin.service';
import { PROMO_SLOTS, PromoCampaign, PromoPartner, PromoReport, PromoReportRequest, PromoReportSend } from './promotions.models';

const iso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

@Component({
  selector: 'app-promo-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressSpinnerModule, MatIconModule, MatDatepickerModule, MatDialogModule, NgxMaterialTimepickerModule, EnCommonTableComponent],
  templateUrl: './reports.component.html',
  styleUrls: ['./promotions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PromoReportsComponent implements OnInit {
  private readonly service = inject(PromotionsAdminService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  @ViewChild('sendDialog', { static: true }) sendDialog!: TemplateRef<unknown>;
  @ViewChild('cancelTpl', { static: true }) cancelTpl!: TemplateRef<unknown>;
  private sendRef?: MatDialogRef<unknown>;

  readonly toDate = toDate;
  readonly toIso = toIsoDate;
  readonly timeTheme = TIMEPICKER_THEME;
  readonly placeBeside = placeTimepickerBeside;
  readonly today = new Date();
  from = iso(new Date(Date.now() - 29 * 86400000));
  to = iso(new Date());
  campaignId = '';
  partnerId = '';
  campaigns: PromoCampaign[] = [];
  partners: PromoPartner[] = [];
  report: PromoReport | null = null;
  maxDay = 1;
  isLoading = false;
  isExporting = false;

  // E-mail the report of a finished campaign at a chosen date and time.
  sendCampaignId = '';
  sendEmails = '';
  sendDate: Date | null = null;
  sendTime = '09:00';
  sends: PromoReportSend[] = [];
  isScheduling = false;
  sendError = '';

  openSend(): void {
    this.sendError = '';
    this.sendRef = this.dialog.open(this.sendDialog, SIDE_PANEL_CONFIG);
    this.cdr.markForCheck();
  }
  closeSend(): void { this.sendRef?.close(); this.cdr.markForCheck(); }

  sendPartnerId = '';

  get sendCampaigns(): PromoCampaign[] {
    return this.sendPartnerId ? this.campaigns.filter(c => c.partnerId === this.sendPartnerId) : this.campaigns;
  }

  private prefillEmail(partnerId?: string | null): void {
    const email = this.partners.find(p => p.id === partnerId)?.contactEmail;
    if (email && !this.sendEmails) this.sendEmails = email;
  }

  pickSendPartner(id: string): void {
    this.sendPartnerId = id;
    if (this.sendCampaignId && !this.sendCampaigns.some(c => c.id === this.sendCampaignId)) this.sendCampaignId = '';
    this.prefillEmail(id);
  }

  pickSendCampaign(id: string): void {
    this.sendCampaignId = id;
    const partnerId = this.campaigns.find(c => c.id === id)?.partnerId;
    if (partnerId) this.sendPartnerId = partnerId;
    this.prefillEmail(partnerId);
  }

  loadSends(): void {
    this.service.scheduledReports().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => { this.sends = r.data ?? []; this.pg.send.page = Math.min(this.pg.send.page, Math.max(1, Math.ceil(this.sends.length / this.pg.send.size))); this.cdr.markForCheck(); }, error: () => undefined
    });
  }

  scheduleSend(): void {
    const recipients = this.sendEmails.split(/[,;\s]+/).filter(Boolean);
    const sendAt = this.sendDate && this.sendTime ? `${toIsoDate(this.sendDate)}T${this.sendTime}` : '';
    const past = !!sendAt && new Date(sendAt).getTime() <= Date.now();
    this.sendError = !this.sendCampaignId && !this.sendPartnerId ? 'Choose a partner or a campaign.' : !recipients.length ? 'Add at least one e-mail address.' : !sendAt ? 'Choose a date and time.' : past ? 'Choose a time in the future.' : '';
    if (this.sendError) { this.cdr.markForCheck(); return; }
    this.isScheduling = true;
    this.service.scheduleReport({ campaignId: this.sendCampaignId || undefined, partnerId: this.sendPartnerId || undefined, recipients, sendAt }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isScheduling = false;
        if (res.success) { this.sendEmails = ''; this.sendDate = null; this.snack.open('Report scheduled', undefined, { duration: 3000 }); this.closeSend(); this.loadSends(); }
        this.cdr.markForCheck();
      },
      error: () => { this.isScheduling = false; this.cdr.markForCheck(); }
    });
  }

  cancelSend(id: string): void {
    this.service.cancelScheduledReport(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => this.loadSends(), error: () => undefined });
  }

  /** Page and page size of each table; the report comes back whole, so paging is done here. */
  pg = { send: { page: 1, size: 10 }, slot: { page: 1, size: 10 }, camp: { page: 1, size: 10 } };
  slice<T>(rows: T[], key: 'send' | 'slot' | 'camp'): T[] {
    const { page, size } = this.pg[key];
    return rows.slice((page - 1) * size, page * size);
  }

  slotColumns: TableColumn[] = [];
  campaignColumns: TableColumn[] = [];
  sendColumns: TableColumn[] = [];

  ngOnInit(): void {
    const n = (v: number | null | undefined): string => (v ?? 0).toLocaleString('en-IN');
    const pct = (v: number | null | undefined): string => `${(v ?? 0).toFixed(1)}%`;
    const num = (key: string, header: string, get: (r: any) => string): TableColumn => ({ key, header, valueGetter: get, cssClass: 'text-end', headerClass: 'text-end' });
    this.slotColumns = [
      { key: 'slot', header: 'Space', valueGetter: r => this.slotLabel(r.slot) },
      num('impressions', 'Views', r => n(r.impressions)), num('clicks', 'Clicks', r => n(r.clicks)), num('ctr', 'Click rate', r => pct(r.ctr))
    ];
    this.campaignColumns = [
      { key: 'title', header: 'Campaign', truncate: true }, { key: 'sponsorName', header: 'Sponsor' },
      num('impressions', 'Views', r => n(r.impressions)), num('clicks', 'Clicks', r => n(r.clicks)), num('ctr', 'Click rate', r => pct(r.ctr)), num('uniqueUsers', 'People', r => n(r.uniqueUsers))
    ];
    this.sendColumns = [
      { key: 'campaignTitle', header: 'Campaign', truncate: true },
      { key: 'sendAt', header: 'Send on', type: 'date', dateFormat: 'dd MMM yyyy, hh:mm a' },
      { key: 'recipients', header: 'To', valueGetter: (r: PromoReportSend) => r.recipients.join(', '), truncate: true },
      { key: 'status', header: 'Status', type: 'status', valueGetter: (r: PromoReportSend) => r.status,
        statusClassMap: { PENDING: 'status-pending', SENT: 'status-active', FAILED: 'status-inactive', CANCELLED: 'status-inactive' } },
      { key: 'lastMessage', header: 'Note', valueGetter: (r: PromoReportSend) => (r.status === 'FAILED' ? r.lastMessage : '') || '-', truncate: true },
      { key: 'actions', header: 'Actions', type: 'template', cellTemplate: this.cancelTpl, cssClass: 'text-center', headerClass: 'text-center', showInMobile: false }
    ];
    this.loadSends();
    this.service.list({ page: 0, size: 200 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: r => { this.campaigns = r.data?.records ?? []; this.cdr.markForCheck(); }, error: () => undefined });
    this.service.partners({ page: 0, size: 200 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: r => { this.partners = r.data?.records ?? []; this.cdr.markForCheck(); }, error: () => undefined });
    this.run();
  }

  slotLabel(code: string): string { return PROMO_SLOTS.find(s => s.code === code)?.label ?? code; }

  kpis(r: PromoReport): { label: string; value: string; icon: string; tone: string }[] {
    const t = r.totals, n = (v: number) => v.toLocaleString('en-IN');
    return [
      { label: 'Views', value: n(t.impressions), icon: 'visibility', tone: 'green' },
      { label: 'Clicks', value: n(t.clicks), icon: 'ads_click', tone: 'orange' },
      { label: 'Click rate', value: `${(t.ctr ?? 0).toFixed(1)}%`, icon: 'percent', tone: 'blue' },
      { label: 'People reached', value: n(t.uniqueUsers), icon: 'groups', tone: 'purple' },
      { label: 'Closed by people', value: n(t.dismissals), icon: 'cancel', tone: 'red' },
      { label: 'Videos started', value: n(t.videoStarts), icon: 'play_circle', tone: 'teal' },
      { label: 'Videos finished', value: n(t.videoCompletions), icon: 'task_alt', tone: 'indigo' }
    ];
  }

  get rangeError(): string {
    if (!this.from || !this.to) return 'Choose a start and an end date.';
    if (this.to < this.from) return 'The end date must be after the start date.';
    const days = (new Date(this.to).getTime() - new Date(this.from).getTime()) / 86400000;
    return days > 366 ? 'The date range can be at most 366 days.' : '';
  }

  private request(): PromoReportRequest {
    return { from: this.from, to: this.to, campaignId: this.campaignId || undefined, partnerId: this.partnerId || undefined };
  }

  run(): void {
    if (this.rangeError) return;
    this.isLoading = true;
    this.service.report(this.request()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isLoading = false;
        this.report = res.success ? res.data : null;
        this.pg.slot.page = this.pg.camp.page = 1;
        this.maxDay = Math.max(1, ...(this.report?.byDay ?? []).map(d => Math.max(d.impressions, d.clicks)));
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  download(): void {
    if (this.rangeError || this.isExporting) return;
    this.isExporting = true;
    this.service.exportCsv(this.request()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isExporting = false;
        if (res.success && res.data) {
          const url = URL.createObjectURL(new Blob([res.data.csv], { type: 'text/csv;charset=utf-8' }));
          const a = document.createElement('a');
          a.href = url; a.download = res.data.filename || 'promotions.csv'; a.click();
          URL.revokeObjectURL(url);
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isExporting = false; this.cdr.markForCheck(); }
    });
  }
}
