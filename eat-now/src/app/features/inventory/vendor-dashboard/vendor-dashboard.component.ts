import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { InventoryManagementService } from '../services/inventory-management.service';
import { LoginService } from '../../../auth/login.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

@Component({
  selector: 'app-vendor-dashboard',
  templateUrl: './vendor-dashboard.component.html',
  styleUrl: './vendor-dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VendorDashboardComponent implements OnInit {
  vendorId = '';
  isLoading = false;

  summary: any = null;
  recentOrders: any[] = [];
  statusBreakdown: any[] = [];
  partialOrders: any[] = [];
  itemMappings: any[] = [];

  constructor(
    private inventoryService: InventoryManagementService,
    private loginService: LoginService,
    private breadcrumbService: BreadcrumbService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Vendor', url: '/core/inventory/vendor-dashboard' },
      { label: 'Dashboard', url: '/core/inventory/vendor-dashboard' }
    ]);
    const session = this.loginService.getUserSession();
    this.vendorId = session?.clientId || '';
    if (this.vendorId) {
      this.loadDashboard();
    }
  }

  loadDashboard(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    let pending = 5;
    const done = () => { if (--pending === 0) { this.isLoading = false; this.cdr.markForCheck(); } };

    this.inventoryService.getVendorDashboardSummary(this.vendorId).subscribe({
      next: (res: any) => {
        if (res?.success) this.summary = res.responseObject || res.data || {};
        done();
      },
      error: () => done()
    });

    this.inventoryService.getVendorRecentOrders(this.vendorId).subscribe({
      next: (res: any) => {
        if (res?.success) this.recentOrders = res.responseObject || res.data || [];
        done();
      },
      error: () => done()
    });

    this.inventoryService.getVendorStatusBreakdown(this.vendorId).subscribe({
      next: (res: any) => {
        if (res?.success) this.statusBreakdown = res.responseObject || res.data || [];
        done();
      },
      error: () => done()
    });

    this.inventoryService.getVendorDashboardPartialOrders(this.vendorId).subscribe({
      next: (res: any) => {
        if (res?.success) this.partialOrders = res.responseObject || res.data || [];
        done();
      },
      error: () => done()
    });

    this.inventoryService.getVendorItemMappings(this.vendorId).subscribe({
      next: (res: any) => {
        if (res?.success) this.itemMappings = res.responseObject || res.data || [];
        done();
      },
      error: () => done()
    });
  }

  getStatusClass(status: string): string {
    switch ((status || '').toUpperCase()) {
      case 'CREATED': return 'status-occupied';
      case 'SHIPPED': return 'status-available';
      case 'RECEIVED': return 'status-available';
      case 'PARTIALLY_ACCEPTED': return 'status-pending';
      case 'CANCELLED': return 'status-maintenance';
      default: return 'status-occupied';
    }
  }

  trackByIdx(i: number): number { return i; }
}
