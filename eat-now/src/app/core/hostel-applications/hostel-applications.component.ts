import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { APIPath } from '../../common-library/api-enum';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { ApiService } from '../../common-library/services/api.service';
import { trackRow } from '../../common-library/utils/track-by';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../shared/services/confirm.service';

export interface HostelApplication {
  id: string;
  email: string;
  status: 'PENDING' | 'APPROVING' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
  reviewedAt?: string;
  rejectReason?: string;
  details: Record<string, unknown>;
}

/** The platform admin checks the hostels that signed up on their own; approving emails the owner's password. */
@Component({
  selector: 'app-hostel-applications',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatInputModule, MatProgressBarModule],
  templateUrl: './hostel-applications.component.html',
  styleUrl: './hostel-applications.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HostelApplicationsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly statuses = [
    { value: 'PENDING', label: 'Waiting', icon: 'bi-hourglass-split' },
    { value: 'APPROVED', label: 'Approved', icon: 'bi-check-circle' },
    { value: 'REJECTED', label: 'Rejected', icon: 'bi-x-circle' }
  ];
  readonly fields = [
    ['ownerFullName', 'Owner'], ['ownerPhone', 'Mobile'],
    ['hostelName', 'Hostel'], ['hostelType', 'Type'], ['addressLine1', 'Address'], ['city', 'City'], ['state', 'State'],
    ['pincode', 'Pincode'], ['propertyOwnership', 'Property'], ['foodLicenseFssai', 'FSSAI']
  ];

  status = 'PENDING';
  items: HostelApplication[] = [];
  loading = false;
  busyId = '';
  rejectingId = '';
  reason = '';

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Applications', url: '/core/hostel-applications' }
    ]);
    this.load();
  }

  load(status = this.status): void {
    this.status = status;
    this.loading = true;
    this.rejectingId = '';
    this.api.doPost<ApiResponse<HostelApplication[]>>(APIPath.APPLICATIONS_ALL, { requestObject: { status } })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.items = res.success && res.data ? res.data : [];
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.cdr.markForCheck();
        }
      });
  }

  value(a: HostelApplication, key: string): string {
    const v = a.details?.[key];
    return typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v || '-');
  }

  approve(a: HostelApplication): void {
    this.confirm.confirm(
      'Approve hostel',
      `Create the account for ${this.value(a, 'hostelName')} and email the password to ${a.email}?`,
      { confirmText: 'Approve' }
    ).subscribe(ok => {
      if (ok) this.act(a, APIPath.APPLICATIONS_APPROVE, { id: a.id });
    });
  }

  reject(a: HostelApplication): void {
    if (!this.reason.trim()) return;
    this.act(a, APIPath.APPLICATIONS_REJECT, { id: a.id, reason: this.reason.trim() });
  }

  startReject(a: HostelApplication): void {
    this.rejectingId = a.id;
    this.reason = '';
  }

  private act(a: HostelApplication, path: APIPath, requestObject: object): void {
    this.busyId = a.id;
    this.cdr.markForCheck();
    this.api.doPost<ApiResponse<unknown>>(path, { requestObject })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.busyId = '';
          if (res.success) this.load();
          else this.cdr.markForCheck();
        },
        error: () => {
          this.busyId = '';
          this.cdr.markForCheck();
        }
      });
  }
}
