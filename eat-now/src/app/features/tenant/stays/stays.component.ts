import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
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
import { BedReservation, BedStay, CheckoutRow, ReservationCloseOutcome } from '../../../shared/services/stay.models';
import { MoveOutDialogComponent, MoveOutDialogData } from '../move-out-dialog/move-out-dialog.component';
import { ReserveBedDialogComponent, ReserveBedDialogData } from '../reserve-bed-dialog/reserve-bed-dialog.component';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { Tenant } from '../../../common-library/model';

type StayTab = 'CHECKOUTS' | 'BEDS' | 'RESERVATIONS';

/**
 * Admin: who checks out when, which beds are free from which date, and bed reservations with advance.
 * Reads /stays/* and /reservations/*; the actual check-out reuses the move-out dialog.
 */
@Component({
  selector: 'app-stays',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatCheckboxModule, MatDialogModule, InrPipe],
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
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly login = inject(LoginService);

  readonly trackRow = trackRow;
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
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Check-outs & reservations', url: '/core/tenant/stays' }
    ]);
    this.reload();
  }

  setTab(t: StayTab): void {
    this.tab = t;
    this.reload();
  }

  reload(): void {
    this.loading = true;
    this.cdr.markForCheck();
    const done = (): void => { this.loading = false; this.cdr.markForCheck(); };
    if (this.tab === 'CHECKOUTS') {
      this.stay.listCheckouts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.checkouts = res?.success ? res.data?.records || [] : []; done(); },
        error: done
      });
    } else if (this.tab === 'BEDS') {
      this.stay.beds().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.beds = res?.success ? res.data || [] : []; done(); },
        error: done
      });
    } else {
      this.stay.listReservations().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.reservations = res?.success ? res.data?.records || [] : []; done(); },
        error: done
      });
    }
  }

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
      width: '560px', maxWidth: '100vw', autoFocus: false, data: { bed }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => { if (ok) this.reload(); });
  }

  close(r: BedReservation, outcome: ReservationCloseOutcome): void {
    if (outcome === 'CANCELLED_FORFEIT' && !confirm(`Keep the advance of ₹${r.advanceAmount} from ${r.fullName}?`)) return;
    this.stay.closeReservation(r.id, outcome).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res?.success) {
        this.api.openSnackBar('Reservation updated.', 'SUCCESS');
        this.reload();
      }
    });
  }

  isOpen(r: BedReservation): boolean {
    return r.status === 'ACTIVE' || r.status === 'EXPIRED';
  }

  /** Pill class from the shared status styles. */
  reservationPill(r: BedReservation): string {
    return r.status === 'ACTIVE' ? 'status-active' : r.status === 'EXPIRED' ? 'status-overdue'
      : r.status === 'CHECKED_IN' ? 'status-paid' : 'status-inactive';
  }
}
