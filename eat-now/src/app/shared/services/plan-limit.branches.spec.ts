import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { LoginService } from '../../auth/login.service';
import { ClientOnboardingService } from '../../core/outlet-onboarding/services/client-onboarding.service';
import { SubscriptionService } from '../../features/finance/services/subscription.service';
import { PlanLimitService } from './plan-limit.service';

describe('PlanLimitService.showBranches', () => {
  function show(locations: number, limit: number | null, owner = true): boolean {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: {} },
        { provide: LoginService, useValue: { hasAnyRole: () => owner } },
        { provide: ClientOnboardingService, useValue: { getAllOnboardings: () => of({ success: true, data: { totalCount: locations } }) } },
        { provide: SubscriptionService, useValue: { getUsage: () => of({ meters: [{ key: 'branches', limit }] }) } }
      ]
    });
    let shown!: boolean;
    TestBed.inject(PlanLimitService).showBranches().subscribe(v => shown = v);
    return shown;
  }

  it('follows the plan, and keeps branches an owner already has', () => {
    expect(show(1, 1)).toBeFalse();
    expect(show(1, 3)).toBeTrue();
    expect(show(1, null)).toBeTrue();
    expect(show(2, 1)).toBeTrue();
    expect(show(1, 3, false)).toBeFalse();
  });
});
