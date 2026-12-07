import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { TenantService } from '../../../shared/services/tenant.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { LoginService } from '../../../auth/login.service';
import { BranchService } from '../../../common-library/services/branch.service';

@Component({
  selector: 'app-tenant-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tenant-profile.component.html',
  styleUrls: ['./tenant-profile.component.scss']
})
export class TenantProfileComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  userName = '';
  userEmail = '';
  userInitials = '';
  primaryRole = 'Tenant';

  roomNumber: string | null = null;
  joinedAt: string | Date | null = null;
  /** Deposit currently held for the resident (/deposits/get heldAmount). */
  securityDeposit: number | null = null;
  hostelLabel = '';
  isLoading = false;

  constructor(
    private breadcrumbService: BreadcrumbService,
    private tenantService: TenantService,
    private paymentService: PaymentService,
    private loginService: LoginService,
    private branchService: BranchService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/tenant/home' },
      { label: 'My Profile', url: '/core/tenant/profile' }
    ]);

    this.initializeUser();
    this.loadTenantDetails();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeUser(): void {
    const session = this.loginService.getUserSession();
    if (session?.username) {
      this.userEmail = session.username;
      this.userName = this.formatUserName(session.username);
      this.userInitials = this.userName.charAt(0).toUpperCase();
      if (session.roles?.length) {
        this.primaryRole = session.roles[0]
          .replace('ROLE_', '')
          .split('_')
          .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ');
      }
    }

    const cachedHostelName = sessionStorage.getItem('active_branch_name');
    if (cachedHostelName) {
      this.hostelLabel = cachedHostelName;
    }

    if (session?.clientId) {
      this.branchService.getAllBranches(session.clientId, 0, 100)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res: any) => {
            if (res.success && res.data?.branches?.length > 0) {
              const branches = res.data.branches;
              const currentBranch = branches.find((b: any) => b.childId === session.childId) || branches[0];
              if (currentBranch) {
                this.hostelLabel = currentBranch.hostelName || currentBranch.branchName || this.hostelLabel;
                this.cdr.markForCheck();
              }
            }
          },
          error: () => {}
        });
    }
  }

  private formatUserName(email: string): string {
    if (!email) return '';
    const namePart = email.split('@')[0];
    return namePart
      .replace(/[._]/g, ' ')
      .split(' ')
      .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  /**
   * Stay details come from /tenants/profile (the rent ledger has no room, join date or deposit);
   * the held deposit comes from /deposits/get.
   */
  loadTenantDetails(): void {
    this.isLoading = true;
    this.tenantService.getMyProfile().pipe(takeUntil(this.destroy$)).subscribe({
      next: (profile) => {
        this.isLoading = false;
        this.roomNumber = profile?.roomDetails?.roomNumber || null;
        this.joinedAt = profile?.stayDetails?.checkInDate || null;
        if (profile?.tenantId) {
          this.loadDeposit(profile.tenantId);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private loadDeposit(tenantId: string): void {
    this.paymentService.getDeposit(tenantId).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        if (res?.success && res.data) {
          this.securityDeposit = Number(res.data.heldAmount) || 0;
          this.cdr.markForCheck();
        }
      },
      error: () => { /* no deposit record */ }
    });
  }

  navigateTo(path: string): void {
    this.router.navigate([path]);
  }

  logout(): void {
    // Revoke the token on the server, then clear the local session
    this.loginService.logoutEverywhere();
  }
}
