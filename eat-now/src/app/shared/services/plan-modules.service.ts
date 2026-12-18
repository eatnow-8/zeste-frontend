import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, tap } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { LoginService } from '../../auth/login.service';

/**
 * Plan modules (INVENTORY, ADVANCED_REPORTS, ...) the signed-in hostel's plan includes, read from
 * subscriptions/usage `plan.modules`. Unknown (not loaded or the call failed) counts as allowed, so a
 * failed lookup never hides a menu; the backend still answers 403 PLAN_UPGRADE_REQUIRED.
 */
@Injectable({ providedIn: 'root' })
export class PlanModulesService {
  private readonly api = inject(ApiService);
  private readonly login = inject(LoginService);
  private readonly modulesSubject = new BehaviorSubject<string[] | null>(null);
  readonly modules$ = this.modulesSubject.asObservable();
  /** Plan name and bed usage for the sidenav card; null until loaded. */
  summary: { planName: string; bedsUsed: number | null; bedsLimit: number | null } | null = null;

  /** Platform staff have no plan, vendors only use their portal: never gated. */
  private exempt(): boolean {
    return this.login.hasAnyRole(['CEO', 'ADMIN', 'VENDOR']);
  }

  has(module: string): boolean {
    const modules = this.modulesSubject.value;
    return this.exempt() || modules === null || modules.includes(module);
  }

  load(): Observable<boolean> {
    if (this.exempt()) return of(true);
    return this.api.doPost<{ success?: boolean; data?: { plan?: { modules?: string[]; planName?: string; maxBeds?: number | null }; beds?: { used?: number | null; limit?: number | null } } }>(
      APIPath.SUBSCRIPTION_USAGE, { requestObject: {} }, true
    ).pipe(
      tap(res => {
        const modules = res?.success ? res.data?.plan?.modules : undefined;
        const d = res?.success ? res.data : undefined;
        this.summary = d?.plan?.planName
          ? { planName: d.plan.planName, bedsUsed: d.beds?.used ?? null, bedsLimit: d.beds?.limit ?? d.plan.maxBeds ?? null }
          : null;
        this.modulesSubject.next(Array.isArray(modules) ? modules.map(m => String(m).toUpperCase()) : null);
      }),
      map(() => true),
      catchError(() => of(true))
    );
  }

  clear(): void {
    this.summary = null;
    this.modulesSubject.next(null);
  }
}
