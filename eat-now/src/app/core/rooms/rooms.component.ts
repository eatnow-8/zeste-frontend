import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { EMPTY, Observable, Subject, forkJoin, of } from 'rxjs';
import { catchError, expand, filter, map, reduce, takeUntil } from 'rxjs/operators';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Bed, Room } from '../../common-library/model';
import { BedTenantDialogComponent } from './bed-tenant-dialog.component';
import { apiErrorStatus } from '../../common-library/services/api.service';
import { RoomService } from '../../shared/services/room.service';
import { BedsService } from '../../shared/services/beds.service';
import { TenantService } from '../../shared/services/tenant.service';
import { LoginService } from '../../auth/login.service';
import { TenantManagementModalComponent } from '../../features/tenant/tenant-management-modal/tenant-management-modal.component';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { onSearchParam } from '../../common-library/utils/search-param';
import { ActivatedRoute } from '@angular/router';

/** Bed availability, normalised from the backend status. */
export type BedState = 'available' | 'occupied' | 'reserved' | 'maintenance';

/** How full a room is, worked out from its beds. */
export type RoomState = 'vacant' | 'partial' | 'full' | 'maintenance';

export interface RoomBed {
  id?: string;
  bedNumber: string;
  state: BedState;
  monthlyRent?: number;
}

export interface RoomCard {
  id?: string;
  roomTypeId?: string;
  roomNumber: string;
  floorName: string;
  roomTypeName: string;
  monthlyRent?: number;
  amenities: string[];
  beds: RoomBed[];
  occupied: number;
  reserved: number;
  available: number;
  state: RoomState;
}

interface PagedResponse<T> {
  success: boolean;
  data?: { records?: T[] };
}

const PAGE_SIZE = 500;

/**
 * Rooms (owner): every room of the hostel as a card, with one bed icon per bed coloured by
 * availability. Uses the same room and bed APIs as Property Config; it only reads data.
 */
@Component({
  selector: 'app-rooms',
  standalone: true,
  templateUrl: './rooms.component.html',
  styleUrl: './rooms.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatSelectModule, MatIconModule, MatTooltipModule]
})
export class RoomsComponent implements OnInit, OnDestroy {
  readonly bedStates: { key: BedState; label: string }[] = [
    { key: 'available', label: 'Available' },
    { key: 'occupied', label: 'Occupied' },
    { key: 'reserved', label: 'Reserved' },
    { key: 'maintenance', label: 'Maintenance' }
  ];

  /** Widget icon tone per bed state (shared .oh-widget-icon colours). */
  readonly bedTone: Record<BedState, string> = {
    available: 'success',
    occupied: 'error',
    reserved: 'warning',
    maintenance: 'neutral'
  };

  readonly roomFilters: { key: RoomState | 'all'; label: string }[] = [
    { key: 'all', label: 'All rooms' },
    { key: 'vacant', label: 'Vacant' },
    { key: 'partial', label: 'Partly filled' },
    { key: 'full', label: 'Full' },
    { key: 'maintenance', label: 'Maintenance' }
  ];

  loading = false;
  error = '';

  rooms: RoomCard[] = [];
  floors: string[] = [];
  roomTypes: string[] = [];

  searchText = '';
  selectedFloor = 'all';
  selectedType = 'all';
  selectedRoomState: RoomState | 'all' = 'all';

  /** Shown rooms, grouped by floor in floor order. */
  floorGroups: { floorName: string; rooms: RoomCard[] }[] = [];
  bedCounts: Record<BedState, number> = { available: 0, occupied: 0, reserved: 0, maintenance: 0 };
  totalBeds = 0;

  private destroy$ = new Subject<void>();

  constructor(
    private roomService: RoomService,
    private bedsService: BedsService,
    private breadcrumbService: BreadcrumbService,
    private router: Router,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private tenantService: TenantService,
    private loginService: LoginService,
    private cdr: ChangeDetectorRef
  ) {}

  /** Only an empty bed can take a new resident, and only users who may create tenants. */
  canOnboard(bed: RoomBed): boolean {
    return bed.state === 'available' && this.loginService.hasPermission('RESIDENTS', 'CREATE');
  }

  /** An occupied bed opens the resident's details (read only). */
  viewTenant(room: RoomCard, bed: RoomBed): void {
    this.dialog.open(BedTenantDialogComponent, {
      width: '560px', maxWidth: '100vw', height: '100vh', position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container', hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop', autoFocus: false,
      data: { bedId: bed.id, bedNumber: bed.bedNumber, roomNumber: room.roomNumber }
    });
  }

  /** Opens the tenant onboarding panel with this room and bed already chosen. */
  onboardToBed(room: RoomCard, bed: RoomBed): void {
    if (bed.state === 'occupied' && bed.id) { this.viewTenant(room, bed); return; }
    if (!this.canOnboard(bed)) return;
    const ref = this.dialog.open(TenantManagementModalComponent, {
      width: '800px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      autoFocus: false,
      data: { tenant: { roomTypeId: room.roomTypeId, roomId: room.id, roomNumber: room.roomNumber, bedId: bed.id, bedNumber: bed.bedNumber } }
    });
    ref.afterClosed().pipe(takeUntil(this.destroy$)).subscribe(result => {
      if (!result) return;
      this.tenantService.createTenant(result).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res: any) => {
          if (res.success) {
            this.snackBar.open('Tenant onboarded successfully', 'Close', { duration: 3000 });
            this.load();
          }
        },
        error: (err: unknown) => {
          // A lost reply may still have saved: reload so the bed shows its real state.
          if (apiErrorStatus(err) === 0) this.load();
          else this.snackBar.open('Failed to onboard tenant', 'Close', { duration: 3000 });
        }
      });
    });
  }

  private readonly searchRoute = inject(ActivatedRoute);
  private readonly searchDestroy = inject(DestroyRef);

  ngOnInit(): void {
    onSearchParam(this.searchRoute, this.searchDestroy, q => { this.searchText = q; }, () => this.applyFilters());
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Rooms', url: '/core/rooms' }
    ]);
    this.load();

    // Clicking "Rooms" in the sidenav while already here re-fetches the rooms list.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        filter(e => e.urlAfterRedirects.split('?')[0] === '/core/rooms'),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        if (!this.loading) this.load();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.cdr.markForCheck();

    forkJoin({
      rooms: this.fetchAll<Room>((page, size) => this.roomService.getRooms(page, size)),
      beds: this.fetchAll<Bed>((page, size) => this.bedsService.getAllBeds(page, size)).pipe(
        // Rooms are still worth showing if beds fail to load.
        catchError(() => of([] as Bed[]))
      )
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ rooms, beds }) => {
          this.rooms = this.buildCards(rooms, beds);
          this.floors = [...new Set(this.rooms.map(r => r.floorName))].sort((a, b) => this.compareFloors(a, b));
          this.roomTypes = this.sortNatural([...new Set(this.rooms.map(r => r.roomTypeName))]);
          this.computeTotals();
          this.applyFilters();
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.rooms = [];
          this.floorGroups = [];
          this.error = 'Could not load rooms. Please try again.';
          this.loading = false;
          this.cdr.markForCheck();
        }
      });
  }

  // ===== Filters =====

  applyFilters(): void {
    const q = this.searchText.trim().toLowerCase();
    const shown = this.rooms.filter(r =>
      (this.selectedFloor === 'all' || r.floorName === this.selectedFloor) &&
      (this.selectedType === 'all' || r.roomTypeName === this.selectedType) &&
      (this.selectedRoomState === 'all' || r.state === this.selectedRoomState) &&
      (!q || r.roomNumber.toLowerCase().includes(q) || r.roomTypeName.toLowerCase().includes(q) ||
        r.floorName.toLowerCase().includes(q))
    );

    const groups = new Map<string, RoomCard[]>();
    for (const room of shown) {
      const list = groups.get(room.floorName) ?? [];
      list.push(room);
      groups.set(room.floorName, list);
    }
    this.floorGroups = this.floors
      .filter(f => groups.has(f))
      .map(floorName => ({ floorName, rooms: groups.get(floorName)! }));
    this.cdr.markForCheck();
  }

  setRoomState(state: RoomState | 'all'): void {
    this.selectedRoomState = state;
    this.applyFilters();
  }

  get hasActiveFilters(): boolean {
    return !!this.searchText || this.selectedFloor !== 'all' || this.selectedType !== 'all' || this.selectedRoomState !== 'all';
  }

  get shownRoomCount(): number {
    return this.floorGroups.reduce((n, g) => n + g.rooms.length, 0);
  }

  resetFilters(): void {
    this.searchText = '';
    this.selectedFloor = 'all';
    this.selectedType = 'all';
    this.selectedRoomState = 'all';
    this.applyFilters();
  }

  roomStateCount(state: RoomState | 'all'): number {
    return state === 'all' ? this.rooms.length : this.rooms.filter(r => r.state === state).length;
  }

  openPropertyConfig(): void {
    this.router.navigate(['/features/config/product-config']);
  }

  // ===== Template helpers =====

  roomStateLabel(state: RoomState): string {
    return { vacant: 'Vacant', partial: 'Partly filled', full: 'Full', maintenance: 'Maintenance' }[state];
  }

  bedStateLabel(state: BedState): string {
    return this.bedStates.find(s => s.key === state)?.label ?? state;
  }

  bedTooltip(bed: RoomBed): string {
    const rent = bed.monthlyRent ? ` · ₹${bed.monthlyRent.toLocaleString('en-IN')}/month` : '';
    return `Bed ${bed.bedNumber}: ${this.bedStateLabel(bed.state)}${rent}`;
  }

  occupancyPercent(room: RoomCard): number {
    return room.beds.length ? Math.round(((room.occupied + room.reserved) / room.beds.length) * 100) : 0;
  }

  trackByFloor(_i: number, g: { floorName: string }): string {
    return g.floorName;
  }

  trackByRoom(_i: number, r: RoomCard): string {
    return r.id ?? r.floorName + r.roomNumber;
  }

  trackByBed(i: number, b: RoomBed): string {
    return b.id ?? String(i);
  }

  // ===== Data =====

  /** Reads every page of a list API (records until a short page). */
  private fetchAll<T>(call: (page: number, size: number) => Observable<PagedResponse<T>>): Observable<T[]> {
    const pageOf = (page: number) => call(page, PAGE_SIZE).pipe(
      map(res => {
        if (!res?.success) {
          throw new Error('request failed');
        }
        return { page, records: res.data?.records ?? [] };
      })
    );
    return pageOf(0).pipe(
      expand(r => (r.records.length === PAGE_SIZE ? pageOf(r.page + 1) : EMPTY)),
      reduce((all, r) => all.concat(r.records), [] as T[])
    );
  }

  private buildCards(rooms: Room[], beds: Bed[]): RoomCard[] {
    const bedsByRoom = new Map<string, Bed[]>();
    for (const bed of beds) {
      const key = bed.roomId || `#${bed.roomNumber}`;
      const list = bedsByRoom.get(key) ?? [];
      list.push(bed);
      bedsByRoom.set(key, list);
    }

    return rooms.map(room => {
      const roomBeds = (bedsByRoom.get(room.id ?? '') ?? bedsByRoom.get(`#${room.roomNumber}`) ?? [])
        // bedNumber arrives as a number from the beds API; beds carry no rent, so use the room's.
        .map(b => ({
          id: b.id,
          bedNumber: String(b.bedNumber ?? ''),
          state: this.toBedState(b.status),
          monthlyRent: b.monthlyRent ?? room.monthlyRent
        }))
        .sort((a, b) => a.bedNumber.localeCompare(b.bedNumber, undefined, { numeric: true }));

      // Rooms whose bed records have not been created yet still show their bed count.
      for (let i = roomBeds.length; i < (room.beds || 0); i++) {
        roomBeds.push({ id: undefined, bedNumber: String(i + 1), state: 'available', monthlyRent: room.monthlyRent });
      }

      // Nobody new can go into a room under maintenance: its free beds are not available.
      if (this.toBedState(room.status) === 'maintenance') {
        roomBeds.filter(b => b.state === 'available').forEach(b => { b.state = 'maintenance'; });
      }

      const occupied = roomBeds.filter(b => b.state === 'occupied').length;
      const reserved = roomBeds.filter(b => b.state === 'reserved').length;
      const available = roomBeds.filter(b => b.state === 'available').length;
      return {
        id: room.id,
        roomTypeId: room.roomTypeId,
        roomNumber: String(room.roomNumber ?? ''),
        floorName: room.floorName?.trim() || 'No floor',
        roomTypeName: room.roomTypeName?.trim() || `${room.beds || roomBeds.length} sharing`,
        monthlyRent: room.monthlyRent,
        amenities: (room.amenityNames || []).map(a => a?.trim()).filter((a): a is string => !!a),
        beds: roomBeds,
        occupied,
        reserved,
        available,
        state: this.toRoomState(room.status, roomBeds)
      };
    }).sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
  }

  private toBedState(status: string | undefined): BedState {
    const s = (status || '').toUpperCase();
    if (['OCCUPIED', 'FILLED', 'ALLOCATED', 'ASSIGNED'].includes(s)) return 'occupied';
    if (['RESERVED', 'BOOKED', 'ON_HOLD'].includes(s)) return 'reserved';
    if (['MAINTENANCE', 'UNDER_MAINTENANCE', 'BLOCKED', 'INACTIVE'].includes(s)) return 'maintenance';
    return 'available';
  }

  private toRoomState(roomStatus: string | undefined, beds: RoomBed[]): RoomState {
    if (this.toBedState(roomStatus) === 'maintenance') return 'maintenance';
    if (!beds.length) return 'vacant';
    const open = beds.filter(b => b.state === 'available').length;
    if (beds.every(b => b.state === 'maintenance')) return 'maintenance';
    if (open === 0) return 'full';
    return open === beds.length ? 'vacant' : 'partial';
  }

  private computeTotals(): void {
    const counts: Record<BedState, number> = { available: 0, occupied: 0, reserved: 0, maintenance: 0 };
    let total = 0;
    for (const room of this.rooms) {
      for (const bed of room.beds) {
        counts[bed.state]++;
        total++;
      }
    }
    this.bedCounts = counts;
    this.totalBeds = total;
  }

  /** Basement, ground, then first, second... (by number when the name has one), else by name. */
  private compareFloors(a: string, b: string): number {
    const rank = (name: string): number => {
      const n = name.toLowerCase();
      if (n.includes('basement')) return -1;
      if (n.includes('ground') || /^g\b/.test(n)) return 0;
      const digits = n.match(/\d+/);
      if (digits) return Number(digits[0]);
      const words = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
      const i = words.findIndex(w => n.includes(w));
      return i >= 0 ? i + 1 : Number.MAX_SAFE_INTEGER;
    };
    return rank(a) - rank(b) || a.localeCompare(b, undefined, { numeric: true });
  }

  private sortNatural(values: string[]): string[] {
    return values.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }
}
