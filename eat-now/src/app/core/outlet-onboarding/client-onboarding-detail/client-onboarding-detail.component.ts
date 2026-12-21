import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ClientOnboardingService } from '../services/client-onboarding.service';
import { ClientOnboardingResponseData } from '../models/onboarding.models';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FileService } from '../../../shared/services/file.service';

@Component({
  selector: 'app-client-onboarding-detail',
  templateUrl: './client-onboarding-detail.component.html',
  styleUrl: './client-onboarding-detail.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ]
})
export class ClientOnboardingDetailComponent implements OnInit {

  public onboardingData: ClientOnboardingResponseData | null = null;
  public isLoading = false;
  private onboardingId: string | null = null;
  public photos: string[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private onboardingService: ClientOnboardingService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
    private fileService: FileService
  ) { }

  ngOnInit(): void {
    this.onboardingId = this.route.snapshot.paramMap.get('id');
    const useClientId = this.route.snapshot.queryParamMap.get('useClientId') === 'true';
    if (this.onboardingId) {
      this.fetchOnboardingDetail(this.onboardingId, useClientId);
    } else {
      this.snackBar.open('Invalid Onboarding ID', 'Close', { duration: 3000 });
      this.router.navigate(['/core/outlet-getAll']);
    }
  }

  fetchOnboardingDetail(id: string, useClientId = false): void {
    this.isLoading = true;
    const request$ = useClientId
      ? this.onboardingService.inquiryOnboardingByClientId(id)
      : this.onboardingService.inquiryOnboarding({ id });
    request$.subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.onboardingData = res.data;
          this.loadPhotos(res.data.hostelPhotos || []);
        } else {
          this.snackBar.open(res.message || 'Failed to fetch details', 'Close', { duration: 3000 });
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.snackBar.open(err.message || 'Error fetching details', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      }
    });
  }

  private loadPhotos(keys: string[]): void {
    this.photos = keys.map(() => '');
    keys.forEach((key, i) => this.fileService.imageSrc(key).subscribe({
      next: src => { this.photos = this.photos.map((p, j) => j === i ? src : p); this.cdr.markForCheck(); },
      error: () => { /* tile stays empty */ }
    }));
  }

  goBack(): void {
    const fromParam = this.route.snapshot.queryParamMap.get('from');
    if (fromParam === 'branches' || fromParam === 'branches-management') {
      this.router.navigate(['/core/branches-management']);
    } else {
      this.router.navigate(['/core/outlet-getAll']);
    }
  }

  onEdit(): void {
    // Use actual record id from fetched data if available (clientId route param case)
    const editId = this.onboardingData?.id || this.onboardingId;
    this.router.navigate(['/core/outlet-onboarding'], { queryParams: { id: editId } });
  }

  getHostelTypeClass(type: string | undefined): string {
    if (!type) return '';
    const t = type.toLowerCase();
    if (t.includes('boy')) return 'type-boys';
    if (t.includes('girl')) return 'type-girls';
    return 'type-coed';
  }
}
