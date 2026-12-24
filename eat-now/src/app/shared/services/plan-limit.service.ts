import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { LoginService } from '../../auth/login.service';
import { SubscriptionService } from '../../features/finance/services/subscription.service';
import { SubscriptionUsageView } from '../../features/finance/services/subscription.models';
import { ClientOnboardingService } from '../../core/outlet-onboarding/services/client-onboarding.service';
import { PreferenceType } from '../../common-library/services/preference.service';

export interface PlanLimitState {
  /** Main hostel + branches already fill the plan's location limit. */
  branches: boolean;
  /** Beds used have reached the plan's bed limit, so no more residents can be onboarded. */
  beds: boolean;
}

/**
 * Tells screens when to disable "Add branch" / "Onboard tenant" and offer an upgrade. The server enforces the
 * same limits (PlanLimits.java) and counts the main hostel as one location, so a plan of 2 allows one branch.
 * Only the owner is limited; platform users and any lookup failure leave everything enabled.
 */
@Injectable({ providedIn: 'root' })
export class PlanLimitService {
  private readonly subscriptions = inject(SubscriptionService);
  private readonly onboarding = inject(ClientOnboardingService);
  private readonly login = inject(LoginService);
  private readonly router = inject(Router);
  private readonly subject = new BehaviorSubject<PlanLimitState>({ branches: false, beds: false });
  readonly state$ = this.subject.asObservable();

  goUpgrade(): void { this.router.navigate(['/core/finance/subscription-upgrade']); }

  /**
   * subscriptions/usage has no branch count (only beds), so its Branches meter always reads 0. The owner's
   * hostel list (main hostel + branches) is the number the server limits, so put that into the meter.
   */
  withLocations(view: SubscriptionUsageView | null): Observable<SubscriptionUsageView | null> {
    const meter = view?.meters.find(m => m.key === 'branches');
    if (!view || !meter || !this.login.hasAnyRole(['SUPER_ADMIN'])) return of(view);
    return this.onboarding.getAllOnboardings({ page: 0, size: 1 }, PreferenceType.ALL).pipe(
      map(res => {
        const locations = res?.success ? res.data?.totalCount : undefined;
        if (typeof locations !== 'number') return view;
        const limit = meter.limit;
        const percent = limit ? Math.min(100, Math.round((locations / limit) * 100)) : 0;
        const level: 'ok' | 'warn' | 'danger' = limit === null ? 'ok' : percent >= 100 ? 'danger' : percent >= 80 ? 'warn' : 'ok';
        return { ...view, meters: view.meters.map(m => m === meter ? { ...m, used: locations, percent, level } : m) };
      }),
      catchError(() => of(view))
    );
  }

  /**
   * Whether the Branches screens are worth showing: the plan allows a second location, or one already exists
   * (a downgraded owner keeps their branches). Unknown plan = show; the server still enforces the limit.
   */
  showBranches(): Observable<boolean> {
    const locations$ = this.onboarding.getAllOnboardings({ page: 0, size: 1 }, PreferenceType.ALL).pipe(
      map(res => (res?.success ? res.data?.totalCount ?? 0 : 0)),
      catchError(() => of(0))
    );
    if (!this.login.hasAnyRole(['SUPER_ADMIN'])) return locations$.pipe(map(count => count > 1));
    const usage$ = this.subscriptions.getUsage(undefined, true).pipe(catchError(() => of(null)));
    return forkJoin([locations$, usage$]).pipe(
      map(([count, view]) => {
        const limit = view?.meters.find(m => m.key === 'branches')?.limit;
        return count > 1 || limit === null || limit === undefined || limit > 1;
      })
    );
  }

  refresh(): void {
    if (!this.login.hasAnyRole(['SUPER_ADMIN'])) return;
    this.subscriptions.getUsage(undefined, true).subscribe({
      next: raw => this.withLocations(raw).subscribe(view => {
        const meter = (key: string) => view?.meters.find(m => m.key === key);
        const branches = meter('branches');
        const beds = meter('beds');
        this.subject.next({
          // the main hostel is already inside "used" now, so the limit is reached when it equals the limit
          branches: !!branches && branches.limit !== null && branches.used >= branches.limit,
          beds: !!beds && beds.limit !== null && beds.used >= beds.limit
        });
      }),
      error: () => this.subject.next({ branches: false, beds: false })
    });
  }
}
