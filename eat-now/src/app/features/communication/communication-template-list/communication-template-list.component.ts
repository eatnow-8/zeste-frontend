import { Subscription } from 'rxjs';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { CommunicationTemplateService, templateChannel } from '../communication-template.service';
import { Router, ActivatedRoute } from '@angular/router';
import { ApiService } from '../../../common-library/services/api.service';

import { trackRow } from '../../../common-library/utils/track-by';
interface CommunicationType {
    id: string;
    label: string;
    description: string;
    icon: string;
    theme: string;
    upcoming?: boolean;
}

@Component({
    selector: 'app-communication-template-list',
    templateUrl: './communication-template-list.component.html',
    styleUrl: './communication-template-list.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommunicationTemplateListComponent implements OnInit, OnDestroy {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;


    communicationTypes: CommunicationType[] = [
        {
            id: 'EMAIL',
            label: 'Email',
            description: 'Manage email notification and alert templates',
            icon: 'bi-envelope',
            theme: 'primary'
        },
        {
            id: 'SMS',
            label: 'SMS',
            description: 'Manage SMS alert and reminder templates',
            icon: 'bi-chat-text',
            theme: 'info',
            upcoming: true
        },
        {
            id: 'IN_APP',
            label: 'In-app Notification',
            description: 'Manage in-app notification templates',
            icon: 'bi-bell',
            theme: 'warning',
            upcoming: true
        },
        {
            id: 'WHATSAPP',
            label: 'WhatsApp',
            description: 'Manage WhatsApp message and campaign templates',
            icon: 'bi-whatsapp',
            theme: 'success',
            upcoming: true
        }
    ];

    selectedType: CommunicationType | null = null;

    allTemplates: any[] = [];
    templates: any[] = [];
    pagedTemplates: any[] = [];
    searchText = '';
    loading = false;
    noDataMessage = 'No templates found.';

    private searchSubject = new Subject<string>();
    private destroy$ = new Subject<void>();
    displayedColumns: string[] = ['templateCode', 'subject', 'active', 'actions'];

    // Pagination
    pageSize = 5;
    currentPage = 1;
    totalItems = 0;
    totalPages = 0;
    pageSizeOptions: number[] = [5, 10, 25, 50];

    constructor(
        private communicationService: CommunicationTemplateService,
        private router: Router,
        private route: ActivatedRoute,
        private cdr: ChangeDetectorRef,
        private breadcrumbService: BreadcrumbService,
        private apiService: ApiService
    ) { }

    /** Backend rule for template codes. */
    private readonly templateCodePattern = /^[A-Z0-9_]{3,64}$/;
    openingByCode = false;

    /** The search text looks like a template code, so "Open by code" can look it up directly. */
    get searchLooksLikeCode(): boolean {
        return this.templateCodePattern.test((this.searchText || '').trim().toUpperCase());
    }

    /** Open the template that applies to this hostel for the typed code (templates/by-code). */
    onOpenByCode(): void {
        const code = (this.searchText || '').trim().toUpperCase();
        if (!this.templateCodePattern.test(code) || this.openingByCode) return;
        this.openingByCode = true;
        this.cdr.markForCheck();
        this.communicationService.getByCode(code, this.selectedType?.id, true)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: t => {
                    this.openingByCode = false;
                    if (t?.id) {
                        this.onEditTemplate(t);
                    } else {
                        this.apiService.openSnackBar(`No template found with code ${code}`, 'WARN');
                    }
                    this.cdr.markForCheck();
                },
                error: () => {
                    this.openingByCode = false;
                    this.apiService.openSnackBar(`No template found with code ${code}`, 'WARN');
                    this.cdr.markForCheck();
                }
            });
    }

    ngOnInit(): void {
        this.breadcrumbService.setBreadcrumbs([
            { label: 'Home', url: '/core/dashboard' },
            { label: 'Communication', url: '/messaging/templates' },
            { label: 'Templates', url: '/messaging/templates' }
        ]);
        this.searchSubject.pipe(
            debounceTime(300),
            distinctUntilChanged(),
            takeUntil(this.destroy$)
        ).subscribe(text => {
            this.searchText = text;
            // No automatic loadTemplates() call here to respect "search on button click"
            this.cdr.markForCheck();
        });

        // Restore selected type from query param (e.g. returning from detail page)
        const typeId = this.route.snapshot.queryParamMap.get('type');
        if (typeId) {
            const foundType = this.communicationTypes.find(t => t.id === typeId);
            if (foundType) {
                this.selectedType = foundType;
                this.loadTemplates(); // Only load if a type is selected via URL
            }
        }
        this.cdr.markForCheck();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private loadSub?: Subscription;

    loadTemplates(): void {
      // Typing searches again: a slow earlier answer must not overwrite the newer one.
      this.loadSub?.unsubscribe();
        this.loading = true;
        this.cdr.markForCheck();
        this.loadSub = this.communicationService.getAllCommunication(this.searchText)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res: any) => {
                    this.loading = false;
                    const data = res?.data || res;
                    const isSuccess = res && (res.success || Array.isArray(res) || Array.isArray(res?.data));
                    if (isSuccess && data) {
                        this.allTemplates = Array.isArray(data) ? data : (data?.records || data?.content || []);
                        this.noDataMessage = 'No templates found.';
                    } else {
                        this.allTemplates = [];
                        this.noDataMessage = res?.message || 'No matching templates found';
                    }
                    this.applyFilterAndPaginate();
                    this.cdr.markForCheck();
                },
                error: (err: any) => {
                    this.loading = false;
                    this.allTemplates = [];
                    this.noDataMessage = err.error?.message || err.message || 'No matching templates found';
                    this.applyFilterAndPaginate();
                    this.cdr.markForCheck();
                }
            });
    }

    applyFilterAndPaginate(): void {
        if (!this.allTemplates) return;

        this.templates = this.allTemplates.filter(t => {
            const matchesSearch = !this.searchText || 
                t.templateCode?.toLowerCase().includes(this.searchText.toLowerCase()) ||
                t.subject?.toLowerCase().includes(this.searchText.toLowerCase());
            
            // Backend field is `channel`; a missing channel means EMAIL.
            const matchesType = !this.selectedType || templateChannel(t) === this.selectedType.id;
            
            return matchesSearch && matchesType;
        });

        this.totalItems = this.templates.length;
        this.totalPages = Math.ceil(this.totalItems / this.pageSize);

        if (this.currentPage > this.totalPages) this.currentPage = 1;

        const start = (this.currentPage - 1) * this.pageSize;
        this.pagedTemplates = this.templates.slice(start, start + this.pageSize);
        this.cdr.markForCheck();
    }

    selectType(type: CommunicationType): void {
        this.selectedType = type;
        this.searchText = '';
        this.currentPage = 1;
        this.loadTemplates(); // Trigger fresh fetch on channel selection
        this.cdr.markForCheck();
    }

    onSearch(): void {
        this.currentPage = 1;
        this.loadTemplates();
    }

    deselectType(): void {
        this.selectedType = null;
        this.searchText = '';
        this.cdr.markForCheck();
    }

    onPageSizeChange(newSize: number): void {
        this.pageSize = +newSize;
        this.currentPage = 1;
        this.totalPages = Math.ceil(this.totalItems / this.pageSize);
        this.pagedTemplates = this.templates.slice(0, this.pageSize);
        this.cdr.markForCheck();
    }

    goToPage(page: number): void {
        this.currentPage = page;
        const start = (page - 1) * this.pageSize;
        this.pagedTemplates = this.templates.slice(start, start + this.pageSize);
        this.cdr.markForCheck();
    }

    nextPage(): void {
        if (this.currentPage < this.totalPages) {
            this.goToPage(this.currentPage + 1);
        }
    }

    prevPage(): void {
        if (this.currentPage > 1) {
            this.goToPage(this.currentPage - 1);
        }
    }

    get pageNumbers(): number[] {
        const pages: number[] = [];
        const maxVisible = 5;
        let start = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
        const end = Math.min(this.totalPages, start + maxVisible - 1);
        if (end - start + 1 < maxVisible) {
            start = Math.max(1, end - maxVisible + 1);
        }
        for (let i = start; i <= end; i++) pages.push(i);
        return pages;
    }

    get showingFrom(): number {
        return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
    }

    get showingTo(): number {
        return Math.min(this.currentPage * this.pageSize, this.totalItems);
    }

    onDeleteTemplate(template: any): void {
        if (!confirm(`Delete template "${template.templateCode}"?`)) return;
        this.communicationService.deleteCommunication(template.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({ next: (res: any) => { if (res?.success) this.loadTemplates(); }, error: () => { /* toasted by ApiService */ } });
    }

    onAddNewTemplate(): void {
        const queryParams = this.selectedType ? { type: this.selectedType.id } : {};
        this.router.navigate(['/messaging/templates/new'], { queryParams });
    }

    onEditTemplate(template: any): void {
        const queryParams = this.selectedType ? { type: this.selectedType.id } : {};
        this.router.navigate(['/messaging/templates', template.id], { queryParams });
    }

    onReset(): void {
        this.searchText = '';
        this.pageSize = 5;
        this.currentPage = 1;
        this.applyFilterAndPaginate();
        this.cdr.markForCheck();
    }

    onSearchChange(text: string): void {
        this.searchSubject.next(text);
    }
}
