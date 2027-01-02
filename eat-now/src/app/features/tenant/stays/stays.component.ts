import { SIDE_PANEL_CONFIG } from '../../../shared/utils/form-panel';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { StayService } from '../../../shared/services/stay.service';
import { ApiService } from '../../../common-library/services/api.service';
import { LoginService } from '../../../auth/login.service';
import { trackRow } from '../../../common-library/utils/track-by';
import { BedReservation, BedStay, CheckoutRow, GuestBill, ReservationCloseOutcome } from '../../../shared/services/stay.models';
import { MoveOutDialogComponent, MoveOutDialogData } from '../move-out-dialog/move-out-dialog.component';
import { ReserveBedDialogComponent, ReserveBedDialogData } from '../reserve-bed-dialog/reserve-bed-dialog.component';
import { EnCommonTableComponent, TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { GuestDialogComponent, GuestDialogData } from '../guest-dialog/guest-dialog.component';
import { AssignBedDialogComponent } from '../assign-bed-dialog/assign-bed-dialog.component';
import { toIsoDate } from '../../../shared/utils/form-panel';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { Tenant } from '../../../common-library/model';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { filterRows } from '../../../common-library/utils/search';

type StayTab = 'CHECKOUTS' | 'BEDS' | 'RESERVATIONS';

/**
 * Admin: who checks out when, which beds are free from which date, and bed reservations with advance.
 * Reads /stays/* and /reservations/*; the actual check-out reuses the move-out dialog.
 */
@Component({
  selector: 'app-stays',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatCheckboxModule, MatDialogModule, InrPipe, EnCommonTableComponent],
  templateUrl: './stays.component.html',
  styleUrl: './stays.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StaysComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly stay = inject(StayService);
  private readonly dialog = inject(MatDialog);
  private readonly api = inject(ApiService);
  private readonly confirmService = inject(ConfirmService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly login = inject(LoginService);

  readonly trackRow = trackRow;

  @ViewChild('personTpl', { static: true }) personTpl!: TemplateRef<unknown>;
  @ViewChild('noticeTpl', { static: true }) noticeTpl!: TemplateRef<unknown>;
  @ViewChild('flagsTpl', { static: true }) flagsTpl!: TemplateRef<unknown>;
  @ViewChild('checkoutActionTpl', { static: true }) checkoutActionTpl!: TemplateRef<unknown>;
  @ViewChild('bedStatusTpl', { static: true }) bedStatusTpl!: TemplateRef<unknown>;
  @ViewChild('bedFreeTpl', { static: true }) bedFreeTpl!: TemplateRef<unknown>;
  @ViewChild('bedReservedTpl', { static: true }) bedReservedTpl!: TemplateRef<unknown>;
  @ViewChild('bedActionTpl', { static: true }) bedActionTpl!: TemplateRef<unknown>;
  @ViewChild('advanceTpl', { static: true }) advanceTpl!: TemplateRef<unknown>;
  @ViewChild('reservationStatusTpl', { static: true }) reservationStatusTpl!: TemplateRef<unknown>;
  @ViewChild('reservationActionTpl', { static: true }) reservationActionTpl!: TemplateRef<unknown>;

  checkoutColumns: TableColumn[] = [];
  bedColumns: TableColumn[] = [];
  reservationColumns: TableColumn[] = [];

  /** Client-side paging: every list is loaded in full. */
  page = 1;
  pageSize = 10;
  readonly pageSizeOptions = [5, 10, 25];
  readonly canEdit = this.login.hasPermission('RESIDENTS', 'EDIT');
  readonly canCreate = this.login.hasPermission('RESIDENTS', 'CREATE');

  tab: StayTab = 'CHECKOUTS';
  loading = false;
  checkouts: CheckoutRow[] = [];
  beds: BedStay[] = [];
  reservations: BedReservation[] = [];
  /** Beds tab filter: only beds that can be reserved. */
  onlyReservable = true;

  ngOnInit(): void {
    const room = (r: { roomNumber?: string; bedNumber?: string | number }): string => `${r.roomNumber} / ${r.bedNumber}`;
    this.checkoutColumns = [
      { key: 'fullName', header: 'Tenant', type: 'template', cellTemplate: this.personTpl },
      { key: 'room', header: 'Room / bed', type: 'text', valueGetter: room },
      { key: 'expectedCheckOutDate', header: 'Checks out', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'notice', header: 'Notice given', type: 'template', cellTemplate: this.noticeTpl },
      { key: 'reason', header: 'Reason', type: 'text', valueGetter: (r: CheckoutRow) => r.reason || '-' },
      { key: 'flags', header: 'Flags', type: 'template', cellTemplate: this.flagsTpl },
      { key: 'next', header: 'Next on this bed', type: 'text', valueGetter: (r: CheckoutRow) => r.reservedFor ? `${r.reservedFor} from ${this.shortDate(r.reservedFrom)}` : '-' },
      { key: 'action', header: '', type: 'template', cellTemplate: this.checkoutActionTpl }
    ];
    this.bedColumns = [
      { key: 'room', header: 'Room / bed', type: 'text', valueGetter: room },
      { key: 'status', header: 'Status', type: 'template', cellTemplate: this.bedStatusTpl },
      { key: 'free', header: 'Free from', type: 'template', cellTemplate: this.bedFreeTpl },
      { key: 'reserved', header: 'Reserved', type: 'template', cellTemplate: this.bedReservedTpl },
      { key: 'earned', header: 'Guest earnings', type: 'text', valueGetter: (b: BedStay) => b.guestRent ? `₹${b.guestRent.toLocaleString('en-IN')}` : '-' },
      { key: 'action', header: '', type: 'template', cellTemplate: this.bedActionTpl }
    ];
    this.reservationColumns = [
      { key: 'fullName', header: 'For', type: 'template', cellTemplate: this.personTpl },
      { key: 'room', header: 'Room / bed', type: 'text', valueGetter: (r: BedReservation) => r.bedId ? room(r) : 'Waiting for bed' },
      { key: 'reservedFrom', header: 'From', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'holdUntil', header: 'Hold until', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'advance', header: 'Advance', type: 'template', cellTemplate: this.advanceTpl },
      { key: 'status', header: 'Status', type: 'template', cellTemplate: this.reservationStatusTpl },
      { key: 'action', header: '', type: 'template', cellTemplate: this.reservationActionTpl }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Check-outs & reservations', url: '/core/tenant/stays' }
    ]);
    this.reload();
  }

  setTab(t: StayTab): void {
    this.tab = t;
    this.search = '';
    this.page = 1;
    this.reload();
  }

  reload(): void {
    this.page = 1;
    this.loading = true;
    this.cdr.markForCheck();
    this.loadError = '';
    const done = (): void => { this.loading = false; this.cdr.markForCheck(); };
    const fail = (message?: string | null): void => { this.loadError = message || 'Could not load this list.'; done(); };
    if (this.tab === 'CHECKOUTS') {
      this.stay.listCheckouts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        // flagText makes the flags searchable as they are shown.
        next: res => {
          if (!res?.success) { fail(res?.message); return; }
          this.checkouts = (res.data?.records || []).map(r => ({ ...r, flagText: this.flagText(r) }));
          done();
        },
        error: (e: Error) => fail(e?.message)
      });
    } else if (this.tab === 'BEDS') {
      this.stay.beds().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          if (!res?.success) { fail(res?.message); return; }
          this.beds = (res.data || []).map(b => ({ ...b, freeText: b.availableFrom ? '' : 'Unknown' }));
          done();
        },
        error: (e: Error) => fail(e?.message)
      });
    } else {
      this.stay.listReservations().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          if (!res?.success) { fail(res?.message); return; }
          this.reservations = (res.data?.records || []).map(r => ({ ...r, waitingText: r.bedId ? '' : 'Waiting for bed' }));
          done();
        },
        error: (e: Error) => fail(e?.message)
      });
    }
  }

  /** The bed is promised to someone else for a day this resident is still expected to be in it. */
  isClash(r: CheckoutRow): boolean {
    return !!r.reservedFrom && (r.reservedFrom < r.expectedCheckOutDate || (r.overdue && r.reservedFrom <= toIsoDate(new Date())));
  }

  private flagText(r: CheckoutRow): string {
    return [r.overdue && 'Overdue', r.shortNotice && 'Short notice', r.withinLockIn && 'In lock-in', this.isClash(r) && 'Booked before they leave']
      .filter(Boolean).join(' ');
  }

  loadError = '';
  search = '';
  get filteredCheckouts(): CheckoutRow[] { return filterRows(this.checkouts, this.search); }
  get filteredBeds(): BedStay[] { return filterRows(this.shownBeds, this.search); }
  get filteredReservations(): BedReservation[] { return filterRows(this.reservations, this.search); }
  get pagedCheckouts(): CheckoutRow[] { return this.slice(this.filteredCheckouts); }
  get pagedBeds(): BedStay[] { return this.slice(this.filteredBeds); }
  get pagedReservations(): BedReservation[] { return this.slice(this.filteredReservations); }
  private slice<T>(rows: T[]): T[] { const i = (this.page - 1) * this.pageSize; return rows.slice(i, i + this.pageSize); }
  goToPage(n: number): void { this.page = n; this.cdr.markForCheck(); }
  onPageSizeChange(size: number): void { this.pageSize = size; this.page = 1; this.cdr.markForCheck(); }
  private shortDate(d: string | undefined | null): string { return d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : ''; }

  get shownBeds(): BedStay[] {
    return this.onlyReservable ? this.beds.filter(b => b.reservable || b.reservationId) : this.beds;
  }

  /** Opens the move-out wizard (deposit settlement + check-out) for the resident of this row. */
  checkOut(row: CheckoutRow): void {
    const tenant: Tenant = {
      id: row.tenantId, fullName: row.fullName, email: '', phone: row.phone || '', roomNumber: row.roomNumber,
      bedNumber: row.bedNumber, bedId: row.bedId, checkInDate: row.checkInDate, active: true,
      expectedCheckOutDate: row.expectedCheckOutDate, noticeGivenOn: row.noticeGivenOn, checkOutReason: row.reason
    };
    this.dialog.open<MoveOutDialogComponent, MoveOutDialogData, boolean>(MoveOutDialogComponent, {
      width: '640px', maxWidth: '100vw', height: '100vh', position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container', hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: true, autoFocus: false, data: { tenant }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(changed => { if (changed) this.reload(); });
  }

  reserve(bed: BedStay): void {
    this.dialog.open<ReserveBedDialogComponent, ReserveBedDialogData, boolean>(ReserveBedDialogComponent, {
      ...SIDE_PANEL_CONFIG, data: { bed }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => { if (ok) this.reload(); });
  }

  addGuest(bed: BedStay): void {
    this.openGuest({ mode: 'CHECKIN', bed });
  }

  extend(row: CheckoutRow): void {
    this.openGuest({ mode: 'EXTEND', tenantId: row.tenantId, name: row.fullName, leaves: row.expectedCheckOutDate });
  }

  /** One tap: the guest leaves today. Extra nights, if any, are billed by the server and collected next. */
  guestOut(row: CheckoutRow): void {
    if (!confirm(`Check out ${row.fullName} today?`)) return;
    this.stay.completeCheckout({ tenantId: row.tenantId, checkOutDate: toIsoDate(new Date()) })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
        if (!res?.success) return;
        this.api.openSnackBar('Guest checked out. The bed is free.', 'SUCCESS');
        if (res.data?.ledgerId && res.data.amount) {
          this.openGuest({ mode: 'COLLECT', name: row.fullName, bill: res.data });
        }
        this.reload();
      });
  }

  private openGuest(data: GuestDialogData): void {
    this.dialog.open<GuestDialogComponent, GuestDialogData, boolean | GuestBill>(GuestDialogComponent, { ...SIDE_PANEL_CONFIG, data })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(done => {
        if (!done) return;
        // An extension is saved first; its amount is shown before any money is recorded.
        if (data.mode === 'EXTEND' && typeof done !== 'boolean') {
          this.openGuest({ mode: 'COLLECT', name: data.name, bill: done });
        }
        this.reload();
      });
  }

  bookWithoutBed(): void {
    this.dialog.open<ReserveBedDialogComponent, ReserveBedDialogData, boolean>(ReserveBedDialogComponent, {
      ...SIDE_PANEL_CONFIG, data: {}
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => { if (ok) this.reload(); });
  }

  assignBed(r: BedReservation): void {
    this.dialog.open<AssignBedDialogComponent, BedReservation, boolean>(AssignBedDialogComponent, {
      width: '420px', maxWidth: '95vw', data: r
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => { if (ok) this.reload(); });
  }

  close(r: BedReservation, outcome: ReservationCloseOutcome): void {
    if (outcome === 'CHECKED_IN') {
      this.sendClose(r, outcome);
      return;
    }
    const advance = `₹${(r.advanceAmount || 0).toLocaleString('en-IN')}`;
    const money = !r.advanceAmount ? 'No advance was paid.'
      : outcome === 'CANCELLED_FORFEIT' ? `The advance of ${advance} is kept.` : `The advance of ${advance} is marked refunded.`;
    this.confirmService.confirm('Cancel reservation', `Cancel the reservation of ${r.fullName}? ${money} This cannot be undone.`,
      { confirmText: 'Cancel reservation', cancelText: 'Keep it', type: 'danger' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(ok => { if (ok) this.sendClose(r, outcome); });
  }

  private sendClose(r: BedReservation, outcome: ReservationCloseOutcome): void {
    this.stay.closeReservation(r.id, outcome).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res?.success) {
        this.api.openSnackBar('Reservation updated.', 'SUCCESS');
        this.reload();
      }
    });
  }

  isOpen(r: BedReservation): boolean {
    return r.status === 'WAITING' || r.status === 'ACTIVE' || r.status === 'EXPIRED';
  }

  /** Pill class from the shared status styles. */
  reservationPill(r: BedReservation): string {
    return r.status === 'ACTIVE' ? 'status-active' : r.status === 'EXPIRED' ? 'status-overdue'
      : r.status === 'CHECKED_IN' ? 'status-paid' : r.status === 'WAITING' ? 'status-pending' : 'status-inactive';
  }
}
