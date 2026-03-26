import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { CommunicationTemplateService } from '../communication-template.service';
import { Router } from '@angular/router';

@Component({
    selector: 'app-communication-template-list',
    templateUrl: './communication-template-list.component.html',
    styleUrl: './communication-template-list.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommunicationTemplateListComponent implements OnInit, OnDestroy {
    templates: any[] = [];
    pagedTemplates: any[] = [];
    searchText: string = '';

    private searchSubject = new Subject<string>();
    displayedColumns: string[] = ['templateCode', 'subject', 'active', 'actions'];

    // Pagination
    pageSize: number = 5;
    currentPage: number = 1;
    totalItems: number = 0;
    totalPages: number = 0;
    pageSizeOptions: number[] = [5, 10, 25, 50];

    constructor(
        private communicationService: CommunicationTemplateService,
        private router: Router,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
        this.searchSubject.pipe(
            debounceTime(300),
            distinctUntilChanged()
        ).subscribe(text => {
            this.searchText = text;
            this.cdr.markForCheck();
        });
        this.loadTemplates();
    }

    ngOnDestroy(): void {
        this.searchSubject.complete();
    }

    loadTemplates(): void {
        this.communicationService.getAllTemplates().subscribe({
            next: (data) => {
                // Handle both raw array and wrapped response
                const results = Array.isArray(data) ? data : (data?.data?.records || []);
                this.templates = results;
                this.totalItems = results.length;

                this.calculatePagination();
                this.pagedTemplates = this.templates.slice(
                    (this.currentPage - 1) * this.pageSize,
                    this.currentPage * this.pageSize
                );
                this.cdr.markForCheck();
            },
            error: (err) => {
                console.error('Error loading templates', err);
            }
        });
    }

    calculatePagination(): void {
        this.totalPages = Math.ceil(this.totalItems / this.pageSize);
    }

    onPageSizeChange(newSize: number): void {
        this.pageSize = newSize;
        this.currentPage = 1;
        this.loadTemplates();
    }

    goToPage(page: number): void {
        this.currentPage = page;
        this.loadTemplates();
    }

    nextPage(): void {
        if (this.currentPage < this.totalPages) {
            this.currentPage++;
            this.loadTemplates();
        }
    }

    prevPage(): void {
        if (this.currentPage > 1) {
            this.currentPage--;
            this.loadTemplates();
        }
    }

    get pageNumbers(): number[] {
        const pages: number[] = [];
        const maxVisiblePages = 5;
        let startPage = Math.max(1, this.currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(this.totalPages, startPage + maxVisiblePages - 1);

        if (endPage - startPage + 1 < maxVisiblePages) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(i);
        }
        return pages;
    }

    get showingFrom(): number {
        return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
    }

    get showingTo(): number {
        return Math.min(this.currentPage * this.pageSize, this.totalItems);
    }

    onAddNewTemplate(): void {
        this.router.navigate(['/communication/templates/new']);
    }

    onEditTemplate(template: any): void {
        this.router.navigate(['/communication/templates', template.id]);
    }

    onFilter(): void {
        // Implementation for filtering could be added here
        this.loadTemplates();
    }

    onReset(): void {
        this.pageSize = 5;
        this.currentPage = 1;
        this.loadTemplates();
    }

    onSearch(event: any): void {
        const filterValue = (event.target as HTMLInputElement).value.toLowerCase();
        this.communicationService.getAllTemplates().subscribe({
            next: (data) => {
                const templates = Array.isArray(data) ? data : (data?.data?.records || []);
                const filtered = templates.filter((t: any) =>
                    t.templateCode.toLowerCase().includes(filterValue) ||
                    t.subject.toLowerCase().includes(filterValue)
                );
                this.pagedTemplates = filtered.slice(0, this.pageSize);
                this.totalItems = filtered.length;
                this.currentPage = 1;
                this.calculatePagination();
            }
        });
    }

    get filteredTemplates(): any[] {
        if (!this.searchText.trim()) return this.pagedTemplates;
        const q = this.searchText.trim().toLowerCase();
        return this.pagedTemplates.filter(t =>
            (t.templateCode || '').toLowerCase().includes(q) ||
            (t.subject || '').toLowerCase().includes(q)
        );
    }

    onSearchChange(text: string): void {
        this.searchSubject.next(text);
    }
}
