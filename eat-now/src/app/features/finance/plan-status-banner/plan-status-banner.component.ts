import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { startWith, switchMap } from 'rxjs/operators';
import { LoginService } from '../../../auth/login.service';
import { SubscriptionService } from '../services/subscription.service';
import { EXPIRY_WARNING_DAYS, PlanStatusInfo } from '../services/subscription.models';

const DISMISS_KEY = 'zeste.planBanner.dismissed';

/**
 * Plan status banner (spec: subscriptions/current — "banners").
 * Shows when the plan is in GRACE ("Your plan ended. Renew by <date> to keep paid features.")
 * or ends within 7 days. One silent call per session (cached in SubscriptionService),
 * refreshed after a purchase. Only for hostel users holding a SUBSCRIPTION permission
 * (never for platform CEO / ADMIN). Dismissal lasts for the browser session.
 */
@Component({
  selector: 'app-plan-status-banner',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './plan-status-banner.component.html',
  styleUrls: ['./plan-status-banner.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlanStatusBannerComponent implements OnInit {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly loginService = inject(LoginService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  status: PlanStatusInfo | null = null;
  visible = false;
  readonly upgradeLink = '/core/finance/subscription-upgrade';

  ngOnInit(): void {
    if (!this.isEligible()) return;
    this.subscriptionService.planStatusChanged$
      .pipe(
        startWith(null),
        switchMap(() => (this.isEligible() ? this.subscriptionService.getPlanStatus$() : of(null))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(status => {
        this.status = status;
        this.visible = !!status && this.shouldShow(status) && !this.isDismissed(status);
        this.cdr.markForCheck();
      });
  }

  get isGrace(): boolean {
    return this.status?.status === 'GRACE';
  }

  get daysText(): string {
    const d = this.status?.daysLeft;
    if (d === null || d === undefined) return '';
    if (d <= 0) return 'today';
    return d === 1 ? 'in 1 day' : `in ${d} days`;
  }

  dismiss(): void {
    if (this.status) {
      try {
        sessionStorage.setItem(DISMISS_KEY, this.dismissToken(this.status));
      } catch {
        /* storage unavailable: dismiss for this view only */
      }
    }
    this.visible = false;
    this.cdr.markForCheck();
  }

  private isEligible(): boolean {
    return this.loginService.isUserLoggedIn()
      && !this.loginService.hasAnyRole(['CEO', 'ADMIN'])
      && this.loginService.hasPermission('SUBSCRIPTION');
  }

  private shouldShow(s: PlanStatusInfo): boolean {
    if (s.status === 'GRACE') return true;
    // A next term already bought (renewal / scheduled change) needs no reminder.
    if (s.status !== 'ACTIVE' || s.isFree || (s.scheduledStartDate && !s.cancelAtPeriodEnd)) return false;
    return s.daysLeft !== null && s.daysLeft >= 0 && s.daysLeft <= EXPIRY_WARNING_DAYS;
  }

  private dismissToken(s: PlanStatusInfo): string {
    return `${s.status}|${s.billingEndDate || ''}|${s.graceUntil || ''}`;
  }

  private isDismissed(s: PlanStatusInfo): boolean {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === this.dismissToken(s);
    } catch {
      return false;
    }
  }
}
