import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { TenantService } from '../../../shared/services/tenant.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { LoginService } from '../../../auth/login.service';
import { BranchService } from '../../../common-library/services/branch.service';
import { StayService } from '../../../shared/services/stay.service';
import { ApiService } from '../../../common-library/services/api.service';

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
  avatarUrl = '';
  primaryRole = 'Tenant';

  roomNumber: string | null = null;
  bedNumber: number | null = null;
  joinedAt: string | Date | null = null;
  /** Deposit currently held for the resident (/deposits/get heldAmount). */
  securityDeposit: number | null = null;
  hostelLabel = '';
  isLoading = false;

  /** Planned check-out (set by the resident from here, or by staff). */
  tenantId = '';
  expectedCheckOutDate: string | null = null;
  noticePeriodDays: number | null = null;
  planningCheckout = false;
  savingCheckout = false;
  checkoutDate: Date | null = null;
  checkoutReason = '';
  readonly minDate = new Date();
  readonly todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  constructor(
    private breadcrumbService: BreadcrumbService,
    private tenantService: TenantService,
    private paymentService: PaymentService,
    private loginService: LoginService,
    private branchService: BranchService,
    private stayService: StayService,
    private apiService: ApiService,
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

  private get avatarKey(): string {
    return `onehostel_avatar_${this.userEmail}`;
  }

  /** shortcut: the photo is kept in this browser only (resized, ~20 KB); the backend has no resident photo field, and residents cannot download files, so move it server-side once that exists. */
  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.apiService.openSnackBar('Please choose an image file.', 'WARN');
      return;
    }
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const scale = Math.max(size / img.width, size / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const w = img.width * scale, h = img.height * scale;
      canvas.getContext('2d')?.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      this.avatarUrl = canvas.toDataURL('image/jpeg', 0.85);
      try {
        localStorage.setItem(this.avatarKey, this.avatarUrl);
      } catch {
        this.apiService.openSnackBar('Could not save the photo on this device.', 'WARN');
      }
      URL.revokeObjectURL(img.src);
      this.cdr.markForCheck();
    };
    img.onerror = () => this.apiService.openSnackBar('That image could not be read.', 'WARN');
    img.src = URL.createObjectURL(file);
  }

  removePhoto(): void {
    localStorage.removeItem(this.avatarKey);
    this.avatarUrl = '';
    this.cdr.markForCheck();
  }

  private initializeUser(): void {
    const session = this.loginService.getUserSession();
    if (session?.username) {
      this.userEmail = session.username;
      this.userName = this.formatUserName(session.username);
      this.userInitials = this.userName.charAt(0).toUpperCase();
      this.avatarUrl = localStorage.getItem(this.avatarKey) || '';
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
        this.bedNumber = profile?.bedDetails?.bedNumber ?? null;
        this.joinedAt = profile?.stayDetails?.checkInDate || null;
        this.tenantId = profile?.tenantId || '';
        this.expectedCheckOutDate = profile?.stayDetails?.expectedCheckOutDate || null;
        this.noticePeriodDays = profile?.stayDetails?.noticePeriodDays ?? null;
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

  openPlan(): void {
    this.checkoutDate = this.expectedCheckOutDate ? new Date(`${this.expectedCheckOutDate}T00:00:00`) : null;
    this.planningCheckout = true;
  }

  submitCheckout(): void {
    if (!this.checkoutDate) return;
    const d = this.checkoutDate;
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.saveCheckout(iso, this.checkoutReason);
  }

  /** Saves (or changes) the planned check-out date; the resident stays until staff complete the check-out. */
  saveCheckout(date: string, reason: string): void {
    if (!date || date < this.todayIso || this.savingCheckout) return;
    this.savingCheckout = true;
    this.stayService.requestCheckout({ expectedCheckOutDate: date, reason: reason.trim() || undefined })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.savingCheckout = false;
          if (res?.success) {
            this.expectedCheckOutDate = date;
            this.planningCheckout = false;
            this.apiService.openSnackBar(res.data?.shortNotice
              ? 'Check-out date saved. It is shorter than your notice period; the hostel may discuss this with you.'
              : 'Check-out date saved.', 'SUCCESS');
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.savingCheckout = false;
          this.cdr.markForCheck();
        }
      });
  }

  cancelCheckout(): void {
    if (this.savingCheckout) return;
    this.savingCheckout = true;
    this.stayService.cancelCheckout()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.savingCheckout = false;
          if (res?.success) {
            this.expectedCheckOutDate = null;
            this.apiService.openSnackBar('Planned check-out cancelled.', 'SUCCESS');
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.savingCheckout = false;
          this.cdr.markForCheck();
        }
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
