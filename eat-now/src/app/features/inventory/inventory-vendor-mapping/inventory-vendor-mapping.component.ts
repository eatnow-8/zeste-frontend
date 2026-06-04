import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

@Component({
  selector: 'app-inventory-vendor-mapping',
  templateUrl: './inventory-vendor-mapping.component.html',
  styleUrl: './inventory-vendor-mapping.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryVendorMappingComponent implements OnInit {
  constructor(private breadcrumbService: BreadcrumbService) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Vendor Mapping', url: '/core/inventory/vendor-mapping' }
    ]);
  }
}
