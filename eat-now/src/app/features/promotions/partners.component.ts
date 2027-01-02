import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { FileService } from '../../shared/services/file.service';
import { PromotionsAdminService } from './promotions-admin.service';
import { PromoPartner } from './promotions.models';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';

const blank = (): PromoPartner => ({ name: '', contactName: '', contactEmail: '', contactPhone: '', website: '', notes: '', active: true, logoKey: null, documents: [] });

const MAX_DOCS = 10;
const MAX_DOC_BYTES = 10 * 1024 * 1024;
const DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const DOC_MIME = (key: string): string => (key.toLowerCase().endsWith('.pdf') ? 'application/pdf' : key.toLowerCase().endsWith('.png') ? 'image/png' : key.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg');

/** Brands that run collab banners. A partner is never deleted; switching it off hides it from the campaign form. */
@Component({
  selector: 'app-promo-partners',
  standalone: true,
  imports: [LiveSearchDirective, CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatSlideToggleModule, MatProgressSpinnerModule, MatDialogModule, EnCommonTableComponent],
  templateUrl: './partners.component.html',
  styleUrls: ['./promotions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PromoPartnersComponent implements OnInit {
  private readonly service = inject(PromotionsAdminService);
  private readonly files = inject(FileService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<unknown>;
  @ViewChild('formDialog', { static: true }) formDialog!: TemplateRef<unknown>;
  private ref?: MatDialogRef<unknown>;

  columns: TableColumn[] = [];
  rows: PromoPartner[] = [];
  totalItems = 0;
  currentPage = 1;
  pageSize = 10;
  search = '';
  active = '';
  isLoading = false;
  isSaving = false;

  p: PromoPartner = blank();
  logoUrl = '';
  logoBusy = false;
  logoError = '';
  docBusy = false;
  docError = '';

  ngOnInit(): void {
    this.columns = [
      { key: 'name', header: 'Partner', truncate: true },
      { key: 'contactName', header: 'Contact', valueGetter: (r: PromoPartner) => [r.contactName, r.contactEmail, r.contactPhone].filter(Boolean).join(' · ') || '-' },
      { key: 'website', header: 'Website', truncate: true, valueGetter: (r: PromoPartner) => r.website || '-' },
      { key: 'active', header: 'Status', type: 'status', valueGetter: (r: PromoPartner) => (r.active ? 'Active' : 'Archived'), statusClassMap: { Active: 'status-active', Archived: 'status-inactive' } },
      { key: 'campaignCount', header: 'Campaigns', type: 'number', valueGetter: (r: PromoPartner) => r.campaignCount ?? '-' },
      { key: 'actions', header: 'Actions', type: 'template', cellTemplate: this.actionsTpl, cssClass: 'text-center', headerClass: 'text-center', showInMobile: false }
    ];
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.partners({ q: this.search.trim() || undefined, active: this.active === '' ? undefined : this.active === 'true', page: this.currentPage - 1, size: this.pageSize })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.isLoading = false; this.rows = res.data?.records ?? []; this.totalItems = res.data?.totalCount ?? 0; this.cdr.markForCheck(); },
        error: () => { this.isLoading = false; this.cdr.markForCheck(); }
      });
  }
  applyFilter(): void { this.currentPage = 1; this.load(); }
  goToPage(n: number): void { this.currentPage = n; this.load(); }
  onPageSize(n: number): void { this.pageSize = n; this.currentPage = 1; this.load(); }

  openNew(): void { this.p = blank(); this.logoUrl = ''; this.logoError = ''; this.docError = ''; this.open(); }
  edit(r: PromoPartner): void {
    if (!r.id) return;
    this.service.partnerGet(r.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (!res.success || !res.data) return;
      this.p = { ...blank(), ...res.data };
      this.logoUrl = res.data.logoUrl ?? '';
      this.logoError = '';
      this.docError = '';
      this.open();
    });
  }
  private open(): void { this.ref = this.dialog.open(this.formDialog, SIDE_PANEL_CONFIG); this.cdr.markForCheck(); }
  closeForm(): void { this.ref?.close(); }

  setActive(r: PromoPartner, active: boolean): void {
    this.service.partnerSave({ ...r, active }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => { if (res.success) this.load(); });
  }

  onLogo(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { this.logoError = 'Use a JPG, PNG or WebP image.'; return; }
    if (file.size > 2 * 1024 * 1024) { this.logoError = 'The logo is over 2 MB. Choose a smaller one.'; return; }
    this.logoError = ''; this.logoBusy = true;
    // The standard upload (same as other screens); the server copies the logo into the promotions folder on save.
    this.files.uploadFiles([file]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.logoBusy = false;
        const key = res?.success ? (res.data as string[])?.[0] : '';
        if (key) { this.p.logoKey = key; this.logoUrl = URL.createObjectURL(file); }
        this.cdr.markForCheck();
      },
      error: () => { this.logoBusy = false; this.cdr.markForCheck(); }
    });
  }

  /* ---------------- Documents (up to 10; PDF, JPEG, PNG, WebP; 10 MB each) ---------------- */

  onDocs(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const picked = Array.from(input.files ?? []);
    input.value = '';
    if (!picked.length) return;
    const kept = this.p.documents ?? [];
    if (kept.length + picked.length > MAX_DOCS) { this.docError = `Attach at most ${MAX_DOCS} documents.`; return; }
    const bad = picked.find(f => !DOC_TYPES.includes(f.type) || f.size > MAX_DOC_BYTES);
    if (bad) { this.docError = `${bad.name}: use a PDF, JPG, PNG or WebP file up to 10 MB.`; return; }
    this.docError = ''; this.docBusy = true;
    this.files.uploadFiles(picked).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.docBusy = false;
        if (res?.success) this.p.documents = [...kept, ...((res.data as string[]) ?? [])];
        this.cdr.markForCheck();
      },
      error: () => { this.docBusy = false; this.cdr.markForCheck(); }
    });
  }

  trackKey = (_: number, k: string) => k;

  removeDoc(key: string): void { this.p.documents = (this.p.documents ?? []).filter(k => k !== key); }

  /** "tenants/zeste07as/9f3c…_agreement.pdf" -> "agreement.pdf" */
  docName(key: string): string { return key.split('/').pop()!.replace(/^[0-9a-f-]{36}_/, ''); }

  openDoc(key: string): void {
    this.files.downloadFile(key).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      const b64 = res?.data?.base64;
      if (!b64) return;
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      window.open(URL.createObjectURL(new Blob([bytes], { type: DOC_MIME(key) })));
    });
  }

  get formError(): string {
    const p = this.p;
    if (!p.name.trim()) return 'Add the partner name.';
    if (p.website && !/^https:\/\/\S+$/i.test(p.website.trim())) return 'The website must start with https://.';
    if (p.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.contactEmail.trim())) return 'The contact email does not look right.';
    if (p.contactPhone && !/^\d{7,15}$/.test(p.contactPhone.replace(/[\s+\-()]/g, ''))) return 'Enter a phone number with 7 to 15 digits.';
    return '';
  }

  save(): void {
    if (this.formError || this.isSaving) return;
    this.isSaving = true;
    this.service.partnerSave({ ...this.p, name: this.p.name.trim(), website: this.p.website?.trim() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) { this.snack.open('Partner saved', undefined, { duration: 3000 }); this.closeForm(); this.load(); }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
