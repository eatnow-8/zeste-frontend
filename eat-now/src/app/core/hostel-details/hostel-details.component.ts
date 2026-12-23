import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ClientOnboardingResponseData } from '../outlet-onboarding/models/onboarding.models';
import { PreferenceService } from '../../common-library/services/preference.service';
import { LoginService } from '../../auth/login.service';
import { FileService } from '../../shared/services/file.service';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';

@Component({
  selector: 'app-hostel-details',
  templateUrl: './hostel-details.component.html',
  styleUrl: './hostel-details.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    MatButtonModule,
    MatProgressSpinnerModule
  ]
})
export class HostelDetailsComponent implements OnInit, OnDestroy {
  hostel: ClientOnboardingResponseData | null = null;
  loading = false;
  error = '';
  /** Data URLs of the saved hostel photos; '' while one is loading or unreadable. */
  photos: string[] = [];

  private clientId: string | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private onboardingService: ClientOnboardingService,
    private preferenceService: PreferenceService,
    private loginService: LoginService,
    private breadcrumbService: BreadcrumbService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private files: FileService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Hostel Details', url: '/core/hostel-details' }
    ]);

    this.clientId = this.preferenceService.getClientId();

    if (this.isSuperAdmin) {
      this.loadHostelForSuperAdmin();
    } else if (this.clientId) {
      this.loadHostelByClientId(this.clientId);
    } else {
      this.error = 'No hostel linked to this account.';
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadHostelForSuperAdmin(): void {
    this.loading = true;
    this.error = '';
    this.cdr.markForCheck();

    this.onboardingService.getMyOnboarding()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (res.success && res.data?.records?.length) {
            this.hostel = res.data.records[0];
            this.clientId = this.hostel.clientId || this.clientId;
            this.loadPhotos();
          } else {
            this.error = res.message || 'No hostel found for this account.';
          }
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.error = 'Error loading hostel details. Please try again.';
          this.loading = false;
          this.cdr.markForCheck();
        }
      });
  }

  private loadHostelByClientId(clientId: string): void {
    this.loading = true;
    this.error = '';
    this.cdr.markForCheck();

    this.onboardingService.inquiryOnboardingByClientId(clientId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (res.success && res.data) {
            this.hostel = res.data;
            this.loadPhotos();
          } else {
            this.error = res.message || 'Failed to load hostel details.';
          }
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.error = 'Error loading hostel details. Please try again.';
          this.loading = false;
          this.cdr.markForCheck();
        }
      });
  }

  private loadPhotos(): void {
    const keys = this.hostel?.hostelPhotos || [];
    this.photos = keys.map(() => '');
    keys.forEach((key, i) => this.files.imageSrc(key).pipe(takeUntil(this.destroy$)).subscribe({
      next: src => { this.photos = this.photos.map((p, j) => j === i ? src : p); this.cdr.markForCheck(); },
      error: () => { /* tile stays empty */ }
    }));
  }

  get isSuperAdmin(): boolean {
    return this.loginService.hasAnyRole(['SUPER_ADMIN']);
  }

  get isCeo(): boolean {
    return this.loginService.hasAnyRole(['CEO']);
  }

  get hostelTypeLabel(): string {
    const map: Record<string, string> = {
      BOYS: 'Boys Hostel',
      GIRLS: 'Girls Hostel',
      CO_ED: 'Co-Living'
    };
    return map[this.hostel?.hostelType || ''] || (this.hostel?.hostelType || '—');
  }

  get propertyOwnershipLabel(): string {
    const map: Record<string, string> = {
      OWNED: 'Owned',
      RENTED: 'Rented',
      LEASED: 'Leased'
    };
    return map[this.hostel?.propertyOwnership || ''] || (this.hostel?.propertyOwnership || '—');
  }

  onEditHostel(): void {
    const id = this.hostel?.id;
    if (!id) return;
    this.router.navigate(['/core/outlet-onboarding'], {
      queryParams: { id, mode: 'hostel_edit' }
    });
  }

  onCeoEdit(): void {
    const id = this.hostel?.id;
    if (!id) return;
    this.router.navigate(['/core/outlet-onboarding'], {
      queryParams: { id, mode: 'ceo_edit' }
    });
  }
}
