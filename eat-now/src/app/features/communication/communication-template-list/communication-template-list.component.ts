import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { CommunicationTemplateService } from '../communication-template.service';
import { Router, ActivatedRoute } from '@angular/router';

interface CommunicationType {
    id: string;
    label: string;
    description: string;
    icon: string;
    color: string;
    bgColor: string;
}

@Component({
    selector: 'app-communication-template-list',
    templateUrl: './communication-template-list.component.html',
    styleUrl: './communication-template-list.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommunicationTemplateListComponent implements OnInit, OnDestroy {

    communicationTypes: CommunicationType[] = [
        {
            id: 'EMAIL',
            label: 'Email',
            description: 'Manage email notification and alert templates',
            icon: 'bi-envelope-fill',
            color: '#1565c0',
            bgColor: '#e3f2fd'
        },
        {
            id: 'SMS',
            label: 'SMS',
            description: 'Manage SMS alert and reminder templates',
            icon: 'bi-chat-text-fill',
            color: '#6a1b9a',
            bgColor: '#f3e5f5'
        },
        {
            id: 'NOTIFICATION',
            label: 'Push Notification',
            description: 'Manage in-app push notification templates',
            icon: 'bi-bell-fill',
            color: '#e65100',
            bgColor: '#fff3e0'
        },
        {
            id: 'WHATSAPP',
            label: 'WhatsApp',
            description: 'Manage WhatsApp message and campaign templates',
            icon: 'bi-whatsapp',
            color: '#1b5e20',
            bgColor: '#e8f5e9'
        }
    ];

    selectedType: CommunicationType | null = null;

    allTemplates: any[] = [];
    templates: any[] = [];
    pagedTemplates: any[] = [];
    searchText = '';
    loading = false;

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
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
        this.searchSubject.pipe(
            debounceTime(300),
            distinctUntilChanged(),
            takeUntil(this.destroy$)
        ).subscribe(text => {
            this.searchText = text;
            this.applyFilterAndPaginate();
            this.cdr.markForCheck();
        });

        // Restore selected type from query param (e.g. returning from detail page)
        const typeParam = this.route.snapshot.queryParamMap.get('type');
        if (typeParam) {
            const found = this.communicationTypes.find(t => t.id === typeParam);
            if (found) this.selectedType = found;
        }

        this.loadTemplates();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    loadTemplates(): void {
        this.loading = true;
        this.cdr.markForCheck();
        this.communicationService.getAllTemplates()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (data) => {
                    this.loading = false;
                    const results = Array.isArray(data) ? data : (data?.data?.records || []);
                    this.allTemplates = results;
                    this.applyFilterAndPaginate();
                    this.cdr.markForCheck();
                },
                error: (err) => {
                    this.loading = false;
                    console.error('Error loading templates', err);
                    this.cdr.markForCheck();
                }
            });
    }

    private applyFilterAndPaginate(): void {
        let filtered = this.allTemplates;

        // Filter by selected channel type
        if (this.selectedType) {
            filtered = filtered.filter(t =>
                (t.type || t.templateType || '').toUpperCase() === this.selectedType!.id
            );
        }

        // Filter by search text
        if (this.searchText.trim()) {
            const q = this.searchText.trim().toLowerCase();
            filtered = filtered.filter(t =>
                (t.templateCode || '').toLowerCase().includes(q) ||
                (t.subject || '').toLowerCase().includes(q)
            );
        }

        this.templates = filtered;
        this.totalItems = filtered.length;
        this.totalPages = Math.ceil(this.totalItems / this.pageSize);
        this.currentPage = 1;
        this.pagedTemplates = filtered.slice(0, this.pageSize);
    }

    selectType(type: CommunicationType): void {
        this.selectedType = type;
        this.searchText = '';
        this.currentPage = 1;
        this.applyFilterAndPaginate();
        this.cdr.markForCheck();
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

    onAddNewTemplate(): void {
        const queryParams = this.selectedType ? { type: this.selectedType.id } : {};
        this.router.navigate(['/communication/templates/new'], { queryParams });
    }

    onEditTemplate(template: any): void {
        const queryParams = this.selectedType ? { type: this.selectedType.id } : {};
        this.router.navigate(['/communication/templates', template.id], { queryParams });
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
