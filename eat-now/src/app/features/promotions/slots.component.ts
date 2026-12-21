import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule } from '@angular/material/chips';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PromotionsAdminService } from './promotions-admin.service';
import { PromoSlotCheck, PromoSlotConfig } from './promotions.models';

/** The route rules, same as the server: starts with "/", up to 120 characters, A-Za-z0-9/_-:*. and "*" only at the end. */
export function routeError(r: string, existing: string[]): string {
  if (!r.startsWith('/')) return 'A route starts with "/".';
  if (r.length > 120) return 'A route can have up to 120 characters.';
  if (!/^[A-Za-z0-9/_\-:*.]+$/.test(r)) return 'Use only letters, numbers and / _ - : . and *.';
  if (r.indexOf('*') !== -1 && r.indexOf('*') !== r.length - 1) return 'A * can only be at the end.';
  if (existing.includes(r)) return 'That route is already in the list.';
  if (existing.length >= 20) return 'A banner space can have up to 20 routes.';
  return '';
}

/** Screens an admin can pick, so nobody has to know or type the address. */
export const PROMO_SCREENS: { route: string; label: string }[] = [
  { route: '/core/tenant/home', label: 'Resident home' },
  { route: '/core/tenant/pay-rent', label: 'Pay rent' },
  { route: '/core/tenant/payment-history', label: 'Payment history' },
  { route: '/core/tenant/menu', label: 'Mess menu' },
  { route: '/core/tenant/mess', label: 'My meals' },
  { route: '/core/tenant/announcements', label: 'Announcements' },
  { route: '/core/tenant/notifications', label: 'Notifications' },
  { route: '/core/tenant/complaints', label: 'Complaints' },
  { route: '/core/tenant/visitors', label: 'Visitor pass' },
  { route: '/core/tenant/room-change', label: 'Change room' },
  { route: '/core/tenant/feedback', label: 'Feedback' },
  { route: '/core/tenant/profile', label: 'Resident profile' },
  { route: '/core/dashboard', label: 'Owner dashboard' }
];
export const ALL_RESIDENT = '/core/tenant/*';

interface SlotCard extends PromoSlotConfig { newRoute: string; routeErr: string; saving: boolean; }

@Component({
  selector: 'app-promo-slots',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatIconModule, MatSelectModule, MatChipsModule, MatSlideToggleModule, MatProgressSpinnerModule, MatCheckboxModule],
  templateUrl: './slots.component.html',
  styleUrls: ['./promotions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PromoSlotsComponent implements OnInit {
  private readonly service = inject(PromotionsAdminService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  cards: SlotCard[] = [];
  checkRoute = '/core/tenant/home';
  checkAudience = 'TENANT';
  checkResult: PromoSlotCheck[] | null = null;
  checking = false;
  isLoading = false;

  ngOnInit(): void {
    this.isLoading = true;
    this.service.slots().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isLoading = false;
        this.cards = (res.data ?? []).map(s => ({ ...s, routes: [...(s.routes ?? [])], newRoute: '', routeErr: '', saving: false }));
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  /** Asks the server why each campaign does or does not show on this screen for this kind of user. */
  check(): void {
    const route = this.checkRoute.trim();
    if (!route.startsWith('/')) return;
    this.checking = true;
    this.service.slotCheck(route, this.checkAudience).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.checking = false; this.checkResult = res.success ? res.data ?? [] : null; this.cdr.markForCheck(); },
      error: () => { this.checking = false; this.cdr.markForCheck(); }
    });
  }

  readonly screens = PROMO_SCREENS;
  readonly allResident = ALL_RESIDENT;
  showAdvanced = false;

  has(c: SlotCard, route: string): boolean { return c.routes.includes(route); }
  toggle(c: SlotCard, route: string): void {
    c.routes = this.has(c, route) ? c.routes.filter(x => x !== route) : [...c.routes, route];
  }
  /** The friendly name of a saved route, or the route itself when it is a custom one. */
  label(route: string): string {
    return route === ALL_RESIDENT ? 'All resident screens' : PROMO_SCREENS.find(s => s.route === route)?.label ?? route;
  }

  addRoute(c: SlotCard): void {
    const r = c.newRoute.trim();
    if (!r) return;
    c.routeErr = routeError(r, c.routes);
    if (c.routeErr) return;
    c.routes = [...c.routes, r];
    c.newRoute = '';
  }
  removeRoute(c: SlotCard, r: string): void { c.routes = c.routes.filter(x => x !== r); }

  save(c: SlotCard): void {
    if (c.maxItems < 1 || c.maxItems > 5) { c.routeErr = 'Show between 1 and 5 banners at a time.'; return; }
    // A route typed but not added as a chip would be dropped silently, so add it first (or show why it can't be).
    if (c.newRoute.trim()) {
      this.addRoute(c);
      if (c.routeErr) return;
    }
    c.routeErr = '';
    c.saving = true;
    this.service.slotSave({ code: c.code, enabled: c.enabled, maxItems: +c.maxItems, routes: c.routes }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        c.saving = false;
        if (res.success) {
          // Show what the server saved, not what was typed.
          if (res.data) Object.assign(c, res.data, { routes: [...(res.data.routes ?? c.routes)] });
          this.snack.open('Saved. The app picks this up within 5 minutes.', undefined, { duration: 4000 });
        }
        this.cdr.markForCheck();
      },
      error: () => { c.saving = false; this.cdr.markForCheck(); }
    });
  }
  trackCode(_: number, c: SlotCard): string { return c.code; }
}
