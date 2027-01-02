import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PageSizeSelectComponent } from '../../../shared/page-size-select/page-size-select.component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { HttpResponse } from '@angular/common/http';
import { Observable, Subject, catchError, debounceTime, distinctUntilChanged, finalize, map, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { LoginService } from '../../../auth/login.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { RoomService } from '../../../shared/services/room.service';
import { ExportService } from '../../../shared/services/export.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { RoomAssetService } from '../services/room-asset.service';
import {
  InvCriteria,
  QrDecodedPayload,
  ROOM_ASSET_STATUS_OPTIONS,
  assetPlacement,
  RoomAsset,
  RoomAssetListResponse,
  isAssetDisposed,
  isAssetUnderRepair,
} from '../services/room-asset.models';
import { RoomAssetFormDialogComponent, RoomAssetFormDialogData } from './room-asset-form-dialog.component';
import { RoomAssetAction, RoomAssetActionDialogComponent, RoomAssetActionDialogData } from './room-asset-action-dialog.component';
import { RoomOption, SIDE_SHEET_CONFIG, loadRoomOptions } from './room-asset-lookups';

interface AssetFilters {
  status: string;
  roomId: string;
  category: string;
}

const EMPTY_FILTERS: AssetFilters = { status: '', roomId: '', category: '' };
const QR_MAX_BYTES = 2 * 1024 * 1024;

@Component({
  selector: 'app-room-assets',
  standalone: true,
  imports: [MatProgressSpinnerModule, PageSizeSelectComponent, CommonModule, FormsModule, MatCardModule, MatDialogModule, MatMenuModule, MatTableModule, MatTooltipModule],
  templateUrl: './room-assets.component.html',
  styleUrl: './room-assets.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomAssetsComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private dialog = inject(MatDialog);
  private assetService = inject(RoomAssetService);
  private roomService = inject(RoomService);
  private exportService = inject(ExportService);
  private loginService = inject(LoginService);
  private apiService = inject(ApiService);
  private breadcrumbService = inject(BreadcrumbService);
  private cdr = inject(ChangeDetectorRef);

  public searchText = '';
  public filters: AssetFilters = { ...EMPTY_FILTERS };
  public isLoading = false;
  public loadError = false;
  public isExporting = false;
  public isScanning = false;
  public busyLabelId: string | null = null;

  public pageSizeOptions: number[] = [10, 20, 50];
  public pageSize = 20;
  public currentPage = 0;
  public totalCount = 0;

  public assets: RoomAsset[] = [];
  public rooms: RoomOption[] = [];
  public displayedColumns: string[] = ['assetTag', 'name', 'category', 'placement', 'condition', 'status', 'purchaseCost', 'actions'];

  public readonly canCreate = this.loginService.hasPermission('INVENTORY', 'CREATE');
  public readonly canEdit = this.loginService.hasPermission('INVENTORY', 'EDIT');

  private searchInput$ = new Subject<string>();
  private reload$ = new Subject<void>();

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Room Assets', url: '/core/inventory/room-assets' },
    ]);

    this.searchInput$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(text => {
      this.searchText = text;
      this.currentPage = 0;
      this.reload$.next();
    });

    // switchMap drops stale responses when the user pages/filters quickly.
    this.reload$.pipe(
      tap(() => { this.isLoading = true; this.loadError = false; this.cdr.markForCheck(); }),
      switchMap(() => this.fetchPage(this.currentPage, this.pageSize).pipe(
        catchError(() => of<RoomAssetListResponse | null>(null)),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(res => {
      this.isLoading = false;
      if (res?.success) {
        this.assets = res.responseObject || [];
        this.totalCount = res.totalCount ?? this.assets.length;
      } else {
        if (res && !res.success) this.apiService.openSnackBar(res.message || 'Could not load assets.', 'ERROR');
        this.assets = [];
        this.totalCount = 0;
        this.loadError = true;
      }
      this.cdr.markForCheck();
    });

    loadRoomOptions(this.roomService).pipe(
      catchError(() => of([] as RoomOption[])),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(rooms => { this.rooms = rooms; this.cdr.markForCheck(); });

    this.reload$.next();
  }

  // ---------- data ----------

  private buildCriteria(): InvCriteria[] {
    const c: InvCriteria[] = [];
    const text = this.searchText.trim();
    if (text) {
      c.push({ field: /^AST-/i.test(text) ? 'assetTag' : 'name', operator: 'LIKE', value: text });
    }
    if (this.filters.status) c.push({ field: 'status', operator: 'EQUALS', value: this.filters.status });
    if (this.filters.roomId) c.push({ field: 'roomId', operator: 'EQUALS', value: this.filters.roomId });
    if (this.filters.category.trim()) c.push({ field: 'category', operator: 'LIKE', value: this.filters.category.trim() });
    return c;
  }

  private fetchPage(page: number, size: number): Observable<RoomAssetListResponse> {
    const criteria = this.buildCriteria();
    return criteria.length
      ? this.assetService.search(criteria, page, size)
      : this.assetService.getAll(page, size);
  }

  loadAssets(): void {
    this.reload$.next();
  }

  get activeFilterCount(): number {
    return [this.filters.status, this.filters.roomId, this.filters.category.trim()].filter(Boolean).length;
  }

  get hasQuery(): boolean {
    return this.activeFilterCount > 0 || !!this.searchText.trim();
  }

  // ---------- toolbar ----------

  onSearchChange(text: string): void {
    this.searchInput$.next(text);
  }

  clearSearch(): void {
    this.searchText = '';
    this.searchInput$.next('');
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Assets',
      fields: [
        { key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle', options: ROOM_ASSET_STATUS_OPTIONS },
        {
          key: 'roomId', label: 'Room', type: 'select', icon: 'bi-door-open',
          options: this.rooms.map(r => ({ value: r.id, label: r.floorName ? `${r.roomNumber} - ${r.floorName}` : r.roomNumber })),
        },
        { key: 'category', label: 'Category', type: 'text', icon: 'bi-tags', placeholder: 'e.g. Furniture' },
      ],
      currentFilters: { ...this.filters },
    };
    const ref = this.dialog.open(SearchFilterDialogComponent, {
      width: '420px', maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      backdropClass: 'cdk-overlay-dark-backdrop',
      hasBackdrop: true, disableClose: false, autoFocus: false, data,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: Record<string, string> | null | undefined) => {
      if (!result) return;
      this.filters = {
        status: result['status'] || '',
        roomId: result['roomId'] || '',
        category: result['category'] || '',
      };
      this.currentPage = 0;
      this.loadAssets();
    });
  }

  onReset(): void {
    this.filters = { ...EMPTY_FILTERS };
    this.searchText = '';
    this.searchInput$.next('');
    this.currentPage = 0;
    this.loadAssets();
  }

  /** Exports the register (all records matching the current search/filters, up to 500) as CSV. */
  onExport(): void {
    if (this.isExporting) return;
    this.isExporting = true;
    this.cdr.markForCheck();
    this.fetchPage(0, 500).pipe(
      finalize(() => { this.isExporting = false; this.cdr.markForCheck(); }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: res => {
        if (!res?.success) {
          if (res) this.apiService.openSnackBar(res.message || 'Could not export the register.', 'ERROR');
          return;
        }
        const rows = (res.responseObject || []).map(a => ({ ...a, placement: this.placementLabel(a) }));
        if (!rows.length) {
          this.apiService.openSnackBar('There are no assets to export.', 'WARN');
          return;
        }
        this.exportService.exportCsv(rows, [
          { header: 'Asset Tag', key: 'assetTag' },
          { header: 'Name', key: 'name' },
          { header: 'Category', key: 'category' },
          { header: 'Serial Number', key: 'serialNumber' },
          { header: 'Placement', key: 'placement' },
          { header: 'Status', key: 'status' },
          { header: 'Condition', key: 'condition' },
          { header: 'Purchase Date', key: 'purchaseDate' },
          { header: 'Purchase Cost', key: 'purchaseCost' },
          { header: 'Vendor', key: 'vendorName' },
          { header: 'Warranty Until', key: 'warrantyUntil' },
          { header: 'Maintenance Cost', key: 'maintenanceCostTotal' },
          { header: 'Last Maintenance', key: 'lastMaintenanceAt' },
        ], `room-asset-register-${new Date().toISOString().substring(0, 10)}`);
        if ((res.totalCount ?? 0) > rows.length) {
          this.apiService.openSnackBar(`Exported the first ${rows.length} of ${res.totalCount} assets. Narrow the filters to export the rest.`, 'WARN');
        }
      },
    });
  }

  /** Scan a QR label from a photo (qr/upload), then land on the asset via its tag. */
  onScanFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g)$/i.test(file.type)) {
      this.apiService.openSnackBar('Upload a PNG or JPEG photo of the QR label.', 'ERROR');
      return;
    }
    if (file.size > QR_MAX_BYTES) {
      this.apiService.openSnackBar('The image must be 2 MB or smaller.', 'ERROR');
      return;
    }
    this.isScanning = true;
    this.cdr.markForCheck();
    this.assetService.uploadQr(file).pipe(
      map(res => {
        if (!res?.success) throw new Error(res?.message || 'Could not read the QR code.');
        return this.parseQr(res.responseObject);
      }),
      switchMap(payload => {
        if (!payload.id && !payload.assetTag) throw new Error('This QR code is not an asset label.');
        return this.assetService.inquiry(payload.id ? { id: payload.id } : { assetTag: payload.assetTag });
      }),
      finalize(() => { this.isScanning = false; this.cdr.markForCheck(); }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: res => {
        const asset = res?.success ? res.responseObject : undefined;
        if (!asset) {
          this.apiService.openSnackBar(res?.message || 'Asset not found.', 'ERROR');
          return;
        }
        this.filters = { ...EMPTY_FILTERS };
        this.searchText = asset.assetTag || asset.name;
        this.searchInput$.next(this.searchText);
        if (this.canEdit && !isAssetDisposed(asset)) this.onEdit(asset);
      },
      error: (err: Error) => this.apiService.openSnackBar(err?.message || 'Could not read the QR code.', 'ERROR'),
    });
  }

  private parseQr(raw: QrDecodedPayload | string | undefined): QrDecodedPayload {
    if (!raw) return {};
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as QrDecodedPayload;
      } catch {
        return /^AST-/i.test(raw.trim()) ? { assetTag: raw.trim() } : {};
      }
    }
    return raw;
  }

  // ---------- row actions ----------

  isDisposed(a: RoomAsset): boolean {
    return isAssetDisposed(a);
  }

  isUnderRepair(a: RoomAsset): boolean {
    return isAssetUnderRepair(a);
  }

  canEditRow(a: RoomAsset): boolean {
    return this.canEdit && !isAssetDisposed(a);
  }

  /** Assignment is refused while under repair and impossible once disposed. */
  canAssignRow(a: RoomAsset): boolean {
    return this.canEditRow(a) && !isAssetUnderRepair(a);
  }

  onAddNew(): void {
    this.openForm(null, true);
  }

  onEdit(asset: RoomAsset): void {
    this.openForm(asset, false);
  }

  private openForm(asset: RoomAsset | null, resetPage: boolean): void {
    const data: RoomAssetFormDialogData = { asset: asset ? this.withRoomNumber(asset) : null };
    this.dialog.open(RoomAssetFormDialogComponent, { ...SIDE_SHEET_CONFIG(), data })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(saved => {
        if (!saved) return;
        if (resetPage) this.currentPage = 0;
        this.loadAssets();
      });
  }

  onAction(asset: RoomAsset, action: RoomAssetAction): void {
    const data: RoomAssetActionDialogData = { asset: this.withRoomNumber(asset), action };
    this.dialog.open(RoomAssetActionDialogComponent, { ...SIDE_SHEET_CONFIG('600px'), data })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(changed => { if (changed) this.loadAssets(); });
  }

  onDownloadLabel(asset: RoomAsset): void {
    this.withLabel(asset, res => {
      if (!this.assetService.saveBlob(res, `${asset.assetTag || asset.name || 'asset'}-label.png`)) {
        this.apiService.openSnackBar('The label could not be downloaded.', 'ERROR');
      }
    });
  }

  onPrintLabel(asset: RoomAsset): void {
    // Open synchronously so pop-up blockers allow it, then fill once the PNG arrives.
    const win = window.open('', '_blank', 'width=420,height=520');
    if (!win) {
      this.apiService.openSnackBar('Allow pop-ups to print the label.', 'WARN');
      return;
    }
    this.withLabel(asset, res => {
      if (!res.body || res.body.size === 0) {
        win.close();
        this.apiService.openSnackBar('The label could not be loaded.', 'ERROR');
        return;
      }
      const url = URL.createObjectURL(res.body);
      const doc = win.document;
      doc.title = `${asset.assetTag || ''} label`;
      const style = doc.createElement('style');
      style.textContent = 'body{margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif}img{max-width:90%}p{margin:6px 0;font-size:14px}';
      doc.head.appendChild(style);
      const img = doc.createElement('img');
      const caption = doc.createElement('p');
      caption.textContent = `${asset.assetTag || ''} ${asset.name}`.trim();
      img.onload = () => {
        win.focus();
        win.print();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      img.src = url;
      doc.body.appendChild(img);
      doc.body.appendChild(caption);
    }, () => win.close());
  }

  private withLabel(asset: RoomAsset, onBlob: (res: HttpResponse<Blob>) => void, onFail?: () => void): void {
    if (this.busyLabelId) return;
    this.busyLabelId = asset.id;
    this.cdr.markForCheck();
    this.assetService.downloadLabel(asset.id).pipe(
      finalize(() => { this.busyLabelId = null; this.cdr.markForCheck(); }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: onBlob,
      error: () => {
        onFail?.();
        this.apiService.openSnackBar('The label could not be downloaded.', 'ERROR');
      },
    });
  }

  // ---------- display helpers ----------

  placementLabel(a: RoomAsset): string {
    return assetPlacement(this.withRoomNumber(a));
  }

  /** Older records carry only the room id. */
  private withRoomNumber(a: RoomAsset): RoomAsset {
    return a.roomNumber || !a.roomId ? { ...a } : { ...a, roomNumber: this.rooms.find(r => r.id === a.roomId)?.roomNumber };
  }

  statusLabel(status?: string): string {
    if (!status) return '-';
    const opt = ROOM_ASSET_STATUS_OPTIONS.find(o => o.value === status);
    return opt ? opt.label : status.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());
  }

  statusClass(status?: string): string {
    switch ((status || '').toUpperCase()) {
      case 'IN_STORE': return 'status-available';
      case 'ASSIGNED':
      case 'IN_USE': return 'status-occupied';
      case 'UNDER_REPAIR':
      case 'IN_REPAIR':
      case 'PENDING': return 'status-pending';
      case 'DISPOSED': return 'status-terminated';
      default: return 'status-maintenance';
    }
  }

  // ---------- pagination ----------

  get showingFrom(): number {
    return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  get pageNumbers(): number[] {
    // Window of at most 7 page buttons around the current page.
    const total = this.totalPages;
    const current = this.currentPage + 1;
    const start = Math.max(1, Math.min(current - 3, total - 6));
    const end = Math.min(total, start + 6);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  get currentPageDisplay(): number {
    return this.currentPage + 1;
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.loadAssets();
  }

  goToPage(page: number): void {
    const zeroPage = page - 1;
    if (zeroPage < 0 || zeroPage >= this.totalPages || zeroPage === this.currentPage) return;
    this.currentPage = zeroPage;
    this.loadAssets();
  }

  prevPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadAssets();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadAssets();
    }
  }

  trackByAssetId(_: number, a: RoomAsset): string {
    return a.id;
  }

  trackByNumber(_: number, n: number): number {
    return n;
  }
}
