import { PlanLimitService } from '../../shared/services/plan-limit.service';
import { PageSizeSelectComponent } from '../../shared/page-size-select/page-size-select.component';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BranchViewDialogComponent } from './branch-view-dialog.component';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Subject } from 'rxjs';
import { takeUntil, finalize, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { BranchService } from '../../common-library/services/branch.service';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ClientOnboardingResponseData } from '../outlet-onboarding/models/onboarding.models';
import { PreferenceService, PreferenceType } from '../../common-library/services/preference.service';
import { BranchData } from '../../common-library/models/branch.models';
import { ConfirmService } from '../../shared/services/confirm.service';
import {
    SearchFilterDialogComponent,
    SearchFilterDialogData,
    FilterField
} from '../../shared/search-filter-dialog/search-filter-dialog.component';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';

@Component({
    selector: 'app-branches-management',
    templateUrl: './branches-management.component.html',
    styleUrls: ['./branches-management.component.scss'],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [LiveSearchDirective, PageSizeSelectComponent, 
        CommonModule,
        FormsModule,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatTableModule,
        MatProgressSpinnerModule,
        MatTooltipModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule
    ]
})
export class BranchesManagementComponent implements OnInit, OnDestroy {
  readonly planLimit = inject(PlanLimitService);

    activeFilters: Record<string, any> = {};
    searchText = '';

    pageSizeOptions: number[] = [5, 10, 25];
    pageSize = 5;
    currentPage = 1;
    totalItems = 0;
    totalPages = 0;

    branches: BranchData[] = [];
    loading = false;
    displayedColumns: string[] = ['hostelName', 'type', 'manager', 'phone', 'city', 'status', 'actions'];
    viewMode: 'grid' | 'list' = 'grid';
    private cardColors: string[] = ['#0F766E', '#9B2C47', '#6D28D9', '#D97706', '#2563EB', '#64748B'];

    getCardColor(index: number): string {
        return this.cardColors[index % this.cardColors.length];
    }

    toggleViewMode(mode: 'grid' | 'list'): void {
        this.viewMode = mode;
        this.cdr.markForCheck();
    }

    private parentClientId: string | null = null;
    private destroy$ = new Subject<void>();
    private searchSubject = new Subject<string>();

    private readonly filterFields: FilterField[] = [
        {
            key: 'hostelType', label: 'Hostel Type', type: 'select', icon: 'bi-gender-ambiguous',
            options: [
                { value: 'BOYS', label: 'Boys' },
                { value: 'GIRLS', label: 'Girls' },
                { value: 'CO_ED', label: 'Co-Living' }
            ]
        },
        {
            key: 'status', label: 'Status', type: 'select', icon: 'bi-circle-half',
            options: [
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' }
            ]
        }
    ];

    constructor(
        public router: Router,
        private dialog: MatDialog,
        private branchService: BranchService,
        private onboardingService: ClientOnboardingService,
        private preferenceService: PreferenceService,
        private confirmService: ConfirmService,
        private snackBar: MatSnackBar,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
    this.planLimit.refresh();
        this.parentClientId = this.preferenceService.getClientId();

        this.searchSubject.pipe(
            debounceTime(300),
            distinctUntilChanged(),
            takeUntil(this.destroy$)
        ).subscribe(text => {
            this.searchText = text;
            this.currentPage = 1;
            this.loadBranches();
        });

        this.loadBranches();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    /* ─── Data Loading ─── */
    loadBranches(): void {
        this.loading = true;
        this.cdr.markForCheck();

        const page = this.currentPage - 1;
        const hasFilters = Object.keys(this.activeFilters).length > 0;
        const hasSearch = !!this.searchText.trim();

        const queryFilters = { ...this.activeFilters };
        if (hasSearch) {
            queryFilters['search'] = this.searchText.trim();
        }

        const request$ = (hasFilters || hasSearch)
            ? this.onboardingService.searchOnboardings(queryFilters, page, this.pageSize, PreferenceType.ALL)
            : this.onboardingService.getAllOnboardings({ page, size: this.pageSize }, PreferenceType.ALL);

        request$.pipe(
            takeUntil(this.destroy$),
            finalize(() => {
                this.loading = false;
                this.cdr.markForCheck();
            })
        ).subscribe({
            next: (response) => {
                if (response.success && response.data && response.data.records && response.data.records.length > 0) {
                    this.branches = response.data.records.map((item: ClientOnboardingResponseData) => ({
                        id: item.id,
                        childId: item.id || item.clientId || item.childClientId || '',
                        hostelName: item.hostelName || '',
                        hostelType: item.hostelType || 'BOYS',
                        city: item.city || '',
                        state: item.state || '',
                        managerName: item.ownerFullName || '—',
                        managerPhone: item.ownerPhone || '—',
                        status: item.active !== false ? (typeof item.status === 'string' ? item.status : 'Active') : 'Inactive',
                        createdAt: item.createdAt ? new Date(item.createdAt) : new Date()
                    }));
                    this.totalItems = response.data.totalCount || this.branches.length;
                    this.totalPages = response.data.totalPages || Math.ceil(this.totalItems / this.pageSize) || 1;
                } else if (this.parentClientId) {
                    this.fetchFromBranchService();
                } else {
                    this.branches = [];
                    this.totalItems = 0;
                    this.totalPages = 1;
                }
                this.cdr.markForCheck();
            },
            error: () => {
                if (this.parentClientId) {
                    this.fetchFromBranchService();
                } else {
                    this.branches = [];
                    this.totalItems = 0;
                    this.totalPages = 1;
                    this.snackBar.open('Error loading branches. Please try again.', 'Close', { duration: 3000 });
                    this.cdr.markForCheck();
                }
            }
        });
    }

    private fetchFromBranchService(): void {
        if (!this.parentClientId) return;

        this.branchService.getAllBranches(this.parentClientId, this.currentPage - 1, this.pageSize)
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => {
                    this.loading = false;
                    this.cdr.markForCheck();
                })
            )
            .subscribe({
                next: (response) => {
                    if (response.success && response.data) {
                        this.branches = [...(response.data.branches || [])];
                        this.totalItems = response.data.totalElements || 0;
                        this.totalPages = response.data.totalPages || Math.ceil(this.totalItems / this.pageSize) || 1;
                    } else {
                        this.branches = [];
                        this.totalItems = 0;
                        this.totalPages = 1;

                        const isNoData = response.message?.toLowerCase().includes('no data') || 
                                        response.message?.toLowerCase().includes('not found') ||
                                        !response.message;

                        if (!isNoData) {
                            this.snackBar.open(response.message || 'Failed to load branches', 'Close', { duration: 3000 });
                        }
                    }
                    this.cdr.markForCheck();
                },
                error: () => {
                    this.branches = [];
                    this.totalItems = 0;
                    this.totalPages = 1;
                    this.snackBar.open('Error loading branches. Please try again.', 'Close', { duration: 3000 });
                    this.cdr.markForCheck();
                }
            });
    }

    /* ─── Search & Filter ─── */
    get filteredBranches(): BranchData[] {
        let items = this.branches;

        const statusFilter = this.activeFilters['status'];
        if (statusFilter) {
            items = items.filter(b => b.status?.toLowerCase() === statusFilter.toLowerCase());
        }

        const typeFilter = this.activeFilters['hostelType'];
        if (typeFilter) {
            items = items.filter(b => b.hostelType?.toUpperCase() === typeFilter.toUpperCase());
        }

        const q = this.searchText.trim().toLowerCase();
        if (!q) return items;

        return items.filter(b =>
            b.hostelName?.toLowerCase().includes(q) ||
            b.managerName?.toLowerCase().includes(q) ||
            b.city?.toLowerCase().includes(q)
        );
    }

    get hasActiveFilters(): boolean {
        return Object.keys(this.activeFilters).length > 0;
    }

    onSearchChange(text: string): void {
        this.searchSubject.next(text);
    }

    onSearch(): void {
        this.currentPage = 1;
        this.cdr.markForCheck();
    }

    onFilter(): void {
        const data: SearchFilterDialogData = {
            title: 'Filter Branches',
            fields: this.filterFields,
            currentFilters: { ...this.activeFilters }
        };

        const dialogRef = this.dialog.open(SearchFilterDialogComponent, {
            width: '420px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
            backdropClass: 'cdk-overlay-dark-backdrop',
            hasBackdrop: true,
            disableClose: false,
            autoFocus: false,
            data
        });

        dialogRef.afterClosed().subscribe((result: Record<string, any> | null) => {
            if (result === null) return;
            this.activeFilters = result;
            this.cdr.markForCheck();
        });
    }

    onReset(): void {
        this.activeFilters = {};
        this.searchText = '';
        this.pageSize = this.pageSizeOptions[0];
        this.currentPage = 1;
        this.loadBranches();
    }

    /* ─── Pagination ─── */
    get showingFrom(): number {
        return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
    }

    get showingTo(): number {
        return Math.min(this.currentPage * this.pageSize, this.totalItems);
    }

    get pageNumbers(): number[] {
        const maxVisible = 5;
        let start = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
        const end = Math.min(this.totalPages, start + maxVisible - 1);
        if (end - start + 1 < maxVisible) {
            start = Math.max(1, end - maxVisible + 1);
        }
        const pages: number[] = [];
        for (let i = start; i <= end; i++) pages.push(i);
        return pages;
    }

    onPageSizeChange(size: number): void {
        this.pageSize = +size;
        this.currentPage = 1;
        this.loadBranches();
    }

    goToPage(page: number): void {
        if (page < 1 || page > this.totalPages) return;
        this.currentPage = page;
        this.loadBranches();
    }

    prevPage(): void {
        if (this.currentPage > 1) { this.currentPage--; this.loadBranches(); }
    }

    nextPage(): void {
        if (this.currentPage < this.totalPages) { this.currentPage++; this.loadBranches(); }
    }

    trackById(_: number, item: BranchData): string {
        return item.childId;
    }

    /* ─── Actions ─── */
    onAddBranch(): void {
        this.router.navigate(['/core/branch-onboarding']);
    }

    onViewBranch(item: BranchData): void {
        const index = this.filteredBranches.indexOf(item);
        this.dialog.open(BranchViewDialogComponent, {
            ...SIDE_PANEL_CONFIG,
            width: '760px',
            data: { id: item.id || item.childId, color: this.getCardColor(Math.max(index, 0)) }
        });
    }

    onEditBranch(item: BranchData): void {
        const id = item.childId;
        if (id) {
            this.router.navigate(['/core/outlet-onboarding'], { queryParams: { id, from: 'branches' } });
        } else {
            this.router.navigate(['/core/branch-onboarding']);
        }
    }

    onDeleteBranch(item: BranchData): void {
        this.confirmService.confirmDelete(item.hostelName).subscribe(confirmed => {
            if (confirmed) {
                this.snackBar.open('Delete functionality coming soon', 'Close', { duration: 2000 });
            }
        });
    }
}
