import { Component, OnInit } from '@angular/core';
import { CommunicationTemplateService } from '../communication-template.service';
import { Router } from '@angular/router';

@Component({
    selector: 'app-communication-template-list',
    templateUrl: './communication-template-list.component.html',
    styleUrl: './communication-template-list.component.scss'
})
export class CommunicationTemplateListComponent implements OnInit {
    templates: any[] = [];
    pagedTemplates: any[] = [];
    displayedColumns: string[] = ['name', 'type', 'events', 'actions'];

    // Pagination
    pageSize: number = 5;
    currentPage: number = 1;
    totalItems: number = 0;
    totalPages: number = 0;
    pageSizeOptions: number[] = [5, 10, 25, 50];

    constructor(
        private communicationService: CommunicationTemplateService,
        private router: Router
    ) { }

    ngOnInit(): void {
        this.loadTemplates();
    }

    loadTemplates(): void {
        this.communicationService.getAllTemplates().subscribe({
            next: (data) => {
                this.templates = data || [];
                this.totalItems = this.templates.length;
                this.calculatePagination();
                this.updatePagedTemplates();
            },
            error: (err) => {
                console.error('Error loading templates', err);
            }
        });
    }

    calculatePagination(): void {
        this.totalPages = Math.ceil(this.totalItems / this.pageSize);
    }

    updatePagedTemplates(): void {
        const startIndex = (this.currentPage - 1) * this.pageSize;
        const endIndex = startIndex + this.pageSize;
        this.pagedTemplates = this.templates.slice(startIndex, endIndex);
    }

    onPageSizeChange(newSize: number): void {
        this.pageSize = newSize;
        this.currentPage = 1;
        this.calculatePagination();
        this.updatePagedTemplates();
    }

    goToPage(page: number): void {
        this.currentPage = page;
        this.updatePagedTemplates();
    }

    nextPage(): void {
        if (this.currentPage < this.totalPages) {
            this.currentPage++;
            this.updatePagedTemplates();
        }
    }

    prevPage(): void {
        if (this.currentPage > 1) {
            this.currentPage--;
            this.updatePagedTemplates();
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

    onSearch(event: any): void {
        const filterValue = (event.target as HTMLInputElement).value.toLowerCase();
        const filtered = this.templates.filter(t =>
            t.templateCode.toLowerCase().includes(filterValue) ||
            t.subject.toLowerCase().includes(filterValue)
        );
        this.pagedTemplates = filtered.slice(0, this.pageSize);
        this.totalItems = filtered.length;
        this.currentPage = 1;
        this.calculatePagination();
    }
}
