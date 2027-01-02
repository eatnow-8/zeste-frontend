import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, switchMap } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { SIDE_PANEL_CONFIG, TIMEPICKER_THEME, placeTimepickerBeside, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { PromotionsAdminService } from './promotions-admin.service';
import {
  PROMO_SLOTS, PROMO_STATUS_LABEL, PromoCampaign, PromoCreative, PromoCtaType, PromoPartner, PromoSlot, PromoStatusAction,
  PromoGeoArea,
} from './promotions.models';
import { MediaMeta, ratioWarning, readMediaMeta } from './media-meta';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';

interface CreativeDraft {
  type: 'IMAGE' | 'VIDEO';
  mediaKey: string;
  posterKey: string;
  altText: string;
  mediaUrl: string;
  posterUrl: string;
  busy: boolean;
  error: string;
  warning: string;
  id?: string;
  width?: number;
  height?: number;
  durationSec?: number;
}

const MB = 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/webm'];
const emptyDraft = (): CreativeDraft => ({ type: 'IMAGE', mediaKey: '', posterKey: '', altText: '', mediaUrl: '', posterUrl: '', busy: false, error: '', warning: '' });

@Component({
  selector: 'app-promotions',
  standalone: true,
  imports: [LiveSearchDirective, CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatCheckboxModule,
    MatSlideToggleModule, MatProgressSpinnerModule, MatDialogModule, MatDatepickerModule, NgxMaterialTimepickerModule, EnCommonTableComponent],
  templateUrl: './promotions.component.html',
  styleUrls: ['./promotions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PromotionsComponent implements OnInit {
  private readonly service = inject(PromotionsAdminService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly confirm = inject(ConfirmService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<unknown>;
  @ViewChild('formDialog', { static: true }) formDialog!: TemplateRef<unknown>;
  private ref?: MatDialogRef<unknown>;

  readonly slots = PROMO_SLOTS;
  readonly statusFilters = ['', 'DRAFT', 'ACTIVE', 'PAUSED', 'ENDED'];
  readonly statusLabel = PROMO_STATUS_LABEL;
  readonly languageOptions = [{ code: 'en', name: 'English' }, { code: 'hi', name: 'Hindi' }, { code: 'te', name: 'Telugu' }];
  readonly pageSizeOptions = [10, 25, 50];
  readonly timeTheme = TIMEPICKER_THEME;
  readonly placeBeside = placeTimepickerBeside;
  readonly toDate = toDate;
  readonly today = new Date();

  tableColumns: TableColumn[] = [];
  rows: PromoCampaign[] = [];
  totalItems = 0;
  currentPage = 1;
  pageSize = 10;
  status = '';
  search = '';
  isLoading = false;
  isSaving = false;
  isOpeningForm = false;

  // ── form state ──
  partners: PromoPartner[] = [];
  partnerId: string | null = null;
  private blankCreatives(): Record<PromoSlot, CreativeDraft> {
    return { TOP_STRIP: emptyDraft(), BOTTOM_CARD: emptyDraft(), APP_OPEN_POPUP: emptyDraft(), HOME_FEED: emptyDraft() };
  }
  /** Dropdown options: the partners matching the search box, plus the picked one so its name never disappears. */
  partnerOptions: PromoPartner[] = [];
  partnerSearch = '';
  private readonly partnerSearch$ = new Subject<string>();

  pickPartner(id: string | null): void {
    const p = this.partners.find(x => x.id === id);
    this.partnerId = p?.id ?? null;
    if (!p) return;
    this.f.sponsorName = p.name;
    this.logo = { key: p.logoKey ?? '', url: p.logoUrl ?? '', busy: false, error: '' };
  }
  onPartnerSearch(q: string): void { this.partnerSearch = q; this.partnerSearch$.next(q); }
  onPartnerPanel(open: boolean, input: HTMLInputElement): void {
    if (open) setTimeout(() => input.focus());
    else if (this.partnerSearch) this.onPartnerSearch('');
  }
  private withPicked(list: PromoPartner[]): PromoPartner[] {
    const picked = this.partners.find(p => p.id === this.partnerId);
    return picked && !list.some(p => p.id === picked.id) ? [picked, ...list] : list;
  }
  private loadPartners(): void {
    this.partnerSearch = '';
    this.service.partners({ active: true, page: 0, size: 200 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.partners = res.data?.records ?? []; this.partnerOptions = this.partners; this.cdr.markForCheck(); }, error: () => undefined
    });
  }
  editingId: string | null = null;
  f = this.blankForm();
  creatives: Record<PromoSlot, CreativeDraft> = this.blankCreatives();
  logo = { key: '', url: '', busy: false, error: '' };
  hostelsInclude = '';
  hostelsExclude = '';

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([{ label: 'Home', url: '/core/dashboard' }, { label: 'Promotions', url: '/features/promotions' }]);
    const badge: Record<string, string> = { Active: 'status-active', Scheduled: 'status-pending', Paused: 'status-pending', Draft: 'status-inactive', Ended: 'status-inactive', Archived: 'status-inactive' };
    this.tableColumns = [
      { key: 'title', header: 'Campaign', truncate: true },
      { key: 'sponsorName', header: 'Sponsor' },
      { key: 'effectiveStatus', header: 'Status', type: 'status', valueGetter: r => this.label(r), statusClassMap: badge },
      { key: 'startAt', header: 'Runs', valueGetter: r => `${this.day(r.startAt)} to ${this.day(r.endAt)}` },
      { key: 'slots', header: 'Slots', valueGetter: (r: PromoCampaign) => (r.slots || []).map((s: PromoSlot) => this.slots.find(x => x.code === s)?.label ?? s).join(', ') },
      { key: 'impressions', header: 'Views', type: 'number', valueGetter: r => r.impressions ?? 0 },
      { key: 'clicks', header: 'Clicks', type: 'number', valueGetter: r => r.clicks ?? 0 },
      { key: 'ctr', header: 'CTR', valueGetter: r => `${(r.ctr ?? 0).toFixed(1)}%` }, // the server sends a percentage
      { key: 'actions', header: 'Actions', type: 'template', cellTemplate: this.actionsTpl, cssClass: 'text-center', headerClass: 'text-center', showInMobile: false }
    ];
    this.partnerSearch$.pipe(
      debounceTime(250),
      switchMap(q => this.service.partners({ q: q.trim() || undefined, active: true, page: 0, size: 50 })),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({ next: res => { this.partnerOptions = this.withPicked(res.data?.records ?? []); this.cdr.markForCheck(); } });
    this.load();
  }

  // ── list ──
  load(): void {
    this.isLoading = true;
    this.service.list({ status: this.status || undefined, q: this.search.trim() || undefined, page: this.currentPage - 1, size: this.pageSize })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.isLoading = false;
          this.rows = res.data?.records ?? [];
          this.totalItems = res.data?.totalCount ?? 0;
          this.cdr.markForCheck();
        },
        error: () => { this.isLoading = false; this.cdr.markForCheck(); }
      });
  }
  applyFilter(): void { this.currentPage = 1; this.load(); }
  goToPage(p: number): void { this.currentPage = p; this.load(); }
  onPageSize(n: number): void { this.pageSize = n; this.currentPage = 1; this.load(); }

  label(r: PromoCampaign): string { const s = r.effectiveStatus || r.status || ''; return PROMO_STATUS_LABEL[s] ?? s; }
  private day(v: string): string { return v ? v.slice(0, 10) : ''; }
  has(r: PromoCampaign, ...s: string[]): boolean { return s.includes(r.effectiveStatus || r.status || ''); }

  act(r: PromoCampaign, action: PromoStatusAction): void {
    if (!r.id) return;
    if (action === 'END') {
      this.confirm.confirm('End this campaign?', 'It stops showing in the apps right away and cannot be started again.', { confirmText: 'End campaign', type: 'danger' })
        .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => ok && this.runAction(r.id!, action));
    } else this.runAction(r.id, action);
  }
  private runAction(id: string, action: PromoStatusAction): void {
    this.service.setStatus(id, action).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { if (res.success) { this.snack.open('Campaign updated', undefined, { duration: 3000 }); this.load(); } }
    });
  }

  // ── form ──
  private blankForm() {
    return {
      title: '', sponsorName: '', priority: 50, weight: 50,
      ctaType: 'NONE' as PromoCtaType, ctaValue: '', ctaLabel: '', ctaFallback: '',
      audiences: ['TENANT'] as string[], platforms: ['PWA', 'ANDROID'] as string[], languages: [] as string[], minAppVersion: '',
      startAt: '', endAt: '', perUserPerDay: 3, perUserTotal: 0, totalImpressions: 0, dismissible: true
    };
  }

  openNew(): void {
    this.editingId = null;
    this.f = this.blankForm();
    this.creatives = this.blankCreatives();
    this.logo = { key: '', url: '', busy: false, error: '' };
    this.partnerId = null;
    this.hostelsInclude = this.hostelsExclude = '';
    this.geoAreas = [];
    this.openPanel();
  }

  duplicate(r: PromoCampaign): void {
    if (!r.id) return;
    this.service.duplicate(r.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res.success && res.data) { this.snack.open('Copy created as a draft', undefined, { duration: 3000 }); this.load(); this.edit(res.data); }
    });
  }

  edit(r: PromoCampaign): void {
    if (!r.id || this.isOpeningForm) return;
    this.isOpeningForm = true;
    this.service.get(r.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isOpeningForm = false;
        if (res.success && res.data) { this.fill(res.data); this.openPanel(); }
        this.cdr.markForCheck();
      },
      error: () => { this.isOpeningForm = false; this.cdr.markForCheck(); }
    });
  }

  private fill(c: PromoCampaign): void {
    this.editingId = c.id ?? null;
    this.f = {
      title: c.title, sponsorName: c.sponsorName, priority: c.priority, weight: c.weight,
      ctaType: c.cta?.type ?? 'NONE', ctaValue: c.cta?.value ?? '', ctaLabel: c.cta?.label ?? '', ctaFallback: c.cta?.fallbackUrl ?? '',
      audiences: [...(c.target?.audiences ?? [])], platforms: [...(c.target?.platforms ?? [])], languages: [...(c.target?.languages ?? [])],
      minAppVersion: c.target?.minAppVersion ?? '',
      startAt: (c.startAt ?? '').slice(0, 16), endAt: (c.endAt ?? '').slice(0, 16),
      perUserPerDay: c.caps?.perUserPerDay ?? 0, perUserTotal: c.caps?.perUserTotal ?? 0, totalImpressions: c.caps?.totalImpressions ?? 0,
      dismissible: c.dismissible
    };
    this.hostelsInclude = (c.target?.clientIds ?? []).join(', ');
    this.geoAreas = (c.target?.geoAreas ?? []).map(a => ({ ...a }));
    this.hostelsExclude = (c.target?.excludeClientIds ?? []).join(', ');
    this.logo = { key: c.sponsorLogoKey ?? '', url: c.sponsorLogoUrl ?? '', busy: false, error: '' };
    this.creatives = this.blankCreatives();
    this.partnerId = c.partnerId ?? null;
    for (const cr of c.creatives ?? []) {
      this.creatives[cr.slot] = { ...emptyDraft(), id: cr.id, type: cr.type, mediaKey: cr.mediaKey, posterKey: cr.posterKey ?? '', altText: cr.altText, width: cr.width, height: cr.height, durationSec: cr.durationSec, mediaUrl: cr.mediaUrl ?? '', posterUrl: cr.posterUrl ?? '' };
    }
  }

  private openPanel(): void {
    this.loadPartners();
    this.ref = this.dialog.open(this.formDialog, { ...SIDE_PANEL_CONFIG, width: '960px' });
    this.cdr.markForCheck();
  }
  closeForm(): void { this.ref?.close(); this.cdr.markForCheck(); }

  timePart(v: string): string { return v ? v.slice(11, 16) : ''; }

  /** The date picker and the clock each set one half of 'YYYY-MM-DDTHH:mm'. */
  setDt(key: 'startAt' | 'endAt', d: Date | null, time: string): void {
    this.f[key] = d ? `${toIsoDate(d)}T${time || (key === 'startAt' ? '00:00' : '23:59')}` : '';
  }

  toggle(list: string[], v: string): void {
    const i = list.indexOf(v);
    if (i >= 0) list.splice(i, 1); else list.push(v);
  }

  // ── uploads ──
  onLogo(ev: Event): void {
    const file = this.pick(ev);
    if (!file) return;
    const err = this.check(file, 'IMAGE');
    if (err) { this.logo.error = err; return; }
    this.logo = { ...this.logo, busy: true, error: '' };
    this.service.upload(file, 'IMAGE').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.logo = { key: res.success ? res.data.key : this.logo.key, url: res.success ? URL.createObjectURL(file) : this.logo.url, busy: false, error: '' }; this.cdr.markForCheck(); },
      error: () => { this.logo.busy = false; this.cdr.markForCheck(); }
    });
  }

  async onMedia(slot: PromoSlot, ev: Event, poster = false): Promise<void> {
    const file = this.pick(ev);
    if (!file) return;
    const d = this.creatives[slot];
    const def = this.slots.find(s => s.code === slot)!;
    const isVideo = !poster && file.type.startsWith('video/');
    let err = this.check(file, isVideo ? 'VIDEO' : 'IMAGE') || (isVideo && !def.video ? 'This slot takes images only.' : '');
    let meta: MediaMeta | null = null;
    if (!err) {
      try {
        meta = await readMediaMeta(file);
        if (!isVideo && (Math.min(meta.width, meta.height) < 200 || Math.max(meta.width, meta.height) > 4096)) err = 'Images must be between 200 and 4096 pixels on each side.';
        else if (isVideo && (meta.durationSec ?? 0) > 30) err = 'The video is longer than 30 seconds. Trim it and try again.';
      } catch { err = isVideo ? 'We could not read this video. Export it again as a standard MP4 or WebM.' : 'We could not read this image. Try another file.'; }
    }
    if (err) { d.error = err; this.cdr.markForCheck(); return; }
    d.busy = true; d.error = ''; d.warning = poster || !meta ? '' : ratioWarning(meta, def.ratio);
    this.cdr.markForCheck();
    this.service.upload(file, poster ? 'POSTER' : isVideo ? 'VIDEO' : 'IMAGE').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        d.busy = false;
        if (res.success) {
          const url = URL.createObjectURL(file);
          if (poster) { d.posterKey = res.data.key; d.posterUrl = url; }
          else {
            d.mediaKey = res.data.key; d.mediaUrl = url; d.type = isVideo ? 'VIDEO' : 'IMAGE';
            d.width = res.data.width ?? meta?.width; d.height = res.data.height ?? meta?.height; d.durationSec = res.data.durationSec ?? meta?.durationSec;
            if (!isVideo) { d.posterKey = ''; d.posterUrl = ''; }
          }
        }
        this.cdr.markForCheck();
      },
      error: () => { d.busy = false; this.cdr.markForCheck(); }
    });
  }

  clearSlot(slot: PromoSlot): void { this.creatives[slot] = emptyDraft(); }

  private pick(ev: Event): File | null {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    return file;
  }
  private check(file: File, kind: 'IMAGE' | 'VIDEO'): string {
    if (kind === 'IMAGE') {
      if (!IMAGE_TYPES.includes(file.type)) return 'Use a JPG, PNG or WebP image.';
      if (file.size > 2 * MB) return 'The image is over 2 MB. Choose a smaller one.';
    } else {
      if (!VIDEO_TYPES.includes(file.type)) return 'Use an MP4 or WebM video.';
      if (file.size > 10 * MB) return 'The video is over 10 MB. Choose a shorter or smaller one.';
    }
    return '';
  }

  // ── validation ──
  get activeSlots(): PromoSlot[] { return this.slots.map(s => s.code).filter(c => !!this.creatives[c].mediaKey); }

  get formError(): string {
    const f = this.f;
    if (!f.title.trim()) return 'Add a campaign title.';
    if (!f.sponsorName.trim()) return 'Add the sponsor name.';
    if (!this.activeSlots.length) return 'Add a picture or video to at least one slot.';
    for (const s of this.activeSlots) {
      const d = this.creatives[s];
      const name = this.slots.find(x => x.code === s)!.label;
      if (!d.altText.trim()) return `${name}: describe the picture in a few words (alt text).`;
      if (d.type === 'VIDEO' && !d.posterKey) return `${name}: a video needs a poster image.`;
    }
    if (f.ctaType !== 'NONE') {
      if (!f.ctaLabel.trim()) return 'Add the button label.';
      if (f.ctaType === 'URL' && !/^https:\/\/\S+$/i.test(f.ctaValue.trim())) return 'The link must start with https://.';
      if (f.ctaType === 'APP') {
        if (!/^[a-z][a-z0-9+.-]{2,29}:\/\/\S*$/.test(f.ctaValue.trim()) || /^(https?|javascript|data|file|blob|vbscript|intent|content):/i.test(f.ctaValue.trim())) return 'The app link looks like partnerapp://offers (not a web address).';
        if (!/^https:\/\/\S+$/i.test(f.ctaFallback.trim())) return 'Add the https address to open when the app is not installed.';
      } else if (f.ctaType !== 'URL' && !/^\+?\d{7,15}$/.test(f.ctaValue.replace(/[\s-]/g, ''))) return 'Enter a phone number with 7 to 15 digits.';
    }
    if (!f.audiences.length) return 'Choose at least one audience.';
    if (!f.platforms.length) return 'Choose at least one platform.';
    for (const a of this.geoAreas) {
      if (!(Math.abs(+a.lat) <= 90 && Math.abs(+a.lng) <= 180) || (!+a.lat && !+a.lng)) return 'Area: latitude is -90 to 90 and longitude -180 to 180.';
      if (!(+a.radiusKm > 0 && +a.radiusKm <= 500)) return 'Area: radius is more than 0 and up to 500 km.';
    }
    if (f.minAppVersion && !/^\d+\.\d+\.\d+$/.test(f.minAppVersion)) return 'Minimum app version looks like 1.2.3.';
    if (!f.startAt || !f.endAt) return 'Set the start and end date and time.';
    if (f.endAt <= f.startAt) return 'The end must be after the start.';
    return '';
  }

  geoAreas: PromoGeoArea[] = [];
  addArea(): void { this.geoAreas = [...this.geoAreas, { label: '', lat: 0, lng: 0, radiusKm: 10 }]; }
  removeArea(i: number): void { this.geoAreas = this.geoAreas.filter((_, k) => k !== i); }
  /** Fills an area from this browser's position (the admin is usually standing in the target city). */
  useMyLocation(a: PromoGeoArea): void {
    navigator.geolocation?.getCurrentPosition(p => {
      a.lat = Math.round(p.coords.latitude * 10000) / 10000;
      a.lng = Math.round(p.coords.longitude * 10000) / 10000;
      this.cdr.markForCheck();
    });
  }

  private ids(v: string): string[] { return v.split(',').map(x => x.trim()).filter(Boolean); }

  private payload(): PromoCampaign {
    const f = this.f;
    const creatives: PromoCreative[] = this.activeSlots.map(slot => {
      const d = this.creatives[slot];
      return { id: d.id, slot, type: d.type, mediaKey: d.mediaKey, posterKey: d.type === 'VIDEO' ? d.posterKey : null, altText: d.altText.trim(), width: d.width, height: d.height, durationSec: d.durationSec };
    });
    return {
      id: this.editingId ?? undefined, partnerId: this.partnerId, title: f.title.trim(), sponsorName: f.sponsorName.trim(), sponsorLogoKey: this.logo.key || null,
      startAt: f.startAt + ':00', endAt: f.endAt + ':00', priority: +f.priority, weight: +f.weight,
      slots: this.activeSlots, creatives,
      cta: { type: f.ctaType, value: f.ctaType === 'NONE' ? '' : f.ctaValue.trim(), label: f.ctaType === 'NONE' ? '' : f.ctaLabel.trim(), fallbackUrl: f.ctaType === 'APP' ? f.ctaFallback.trim() : null },
      target: { audiences: f.audiences, platforms: f.platforms, clientIds: this.ids(this.hostelsInclude), excludeClientIds: this.ids(this.hostelsExclude), languages: f.languages, minAppVersion: f.minAppVersion || null, geoAreas: this.geoAreas.map(a => ({ label: a.label.trim(), lat: +a.lat, lng: +a.lng, radiusKm: +a.radiusKm })) },
      caps: { perUserPerDay: +f.perUserPerDay || 0, perUserTotal: +f.perUserTotal || 0, totalImpressions: +f.totalImpressions || 0 },
      dismissible: f.dismissible
    };
  }

  save(publish: boolean): void {
    if (this.formError || this.isSaving) return;
    this.isSaving = true;
    this.service.save(this.payload()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        if (!res.success) { this.isSaving = false; this.cdr.markForCheck(); return; }
        if (!publish) return this.saved('Campaign saved as a draft');
        this.service.setStatus(res.data.id!, 'PUBLISH').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: r2 => r2.success ? this.saved('Campaign published') : this.saved('Saved as a draft, but it could not be published'),
          error: () => this.saved('Saved as a draft, but it could not be published')
        });
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
  private saved(msg: string): void {
    this.isSaving = false;
    this.snack.open(msg, undefined, { duration: 3000 });
    this.closeForm();
    this.load();
  }
}
