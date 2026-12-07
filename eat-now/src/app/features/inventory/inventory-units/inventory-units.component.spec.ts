import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { InventoryUnitsComponent, InventoryUnit } from './inventory-units.component';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { of } from 'rxjs';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { By } from '@angular/platform-browser';
import { INVENTORY_UOMS } from '../services/inventory-management.service';

describe('InventoryUnitsComponent', () => {
  let component: InventoryUnitsComponent;
  let fixture: ComponentFixture<InventoryUnitsComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;

  const mockUnits: InventoryUnit[] = [
    { id: '1', name: 'Kilograms', shortName: 'kg', isActive: true },
    { id: '2', name: 'Grams', shortName: 'g', isActive: true },
    { id: '5', name: 'Meters', shortName: 'm', isActive: false }
  ];

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    await TestBed.configureTestingModule({
      imports: [
        MatDialogModule,
        NoopAnimationsModule
      ],
      declarations: [InventoryUnitsComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ConfirmService, useValue: confirmSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryUnitsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /** Replaces the fixed backend UOM list with a small fixture that includes an inactive unit. */
  function seed(units: InventoryUnit[]): void {
    (component as any).allUnits = [...units];
    (component as any).applyAllFilters();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should list the fixed backend UOMs (all active) on init', () => {
    expect(component.filteredUnits.length).toBe(INVENTORY_UOMS.length);
    expect(component.filteredUnits.every(u => u.isActive)).toBeTrue();
    expect(component.filteredUnits[0].shortName).toBe(INVENTORY_UOMS[0].code);
    expect(component.pagedUnits.length).toBe(Math.min(5, INVENTORY_UOMS.length));
  });

  describe('with a seeded unit list', () => {
    beforeEach(() => seed(mockUnits));

    it('should initialize with paged units', () => {
      expect(component.pagedUnits.length).toBe(3);
      expect(component.pagedUnits[0].name).toBe('Kilograms');
    });

    it('should filter by Active status', () => {
      component.onSelectStatusChange('Active');
      expect(component.filteredUnits.length).toBe(2);
      expect(component.filteredUnits.every(u => u.isActive)).toBeTrue();
    });

    it('should filter by Inactive status', () => {
      component.onSelectStatusChange('Inactive');
      expect(component.filteredUnits.length).toBe(1);
      expect(component.filteredUnits[0].isActive).toBeFalse();
    });

    it('should cycle filters on onFilter()', () => {
      // Start at All
      component.onFilter(); // All -> Active
      expect(component.selectedStatusFilter).toBe('Active');
    
      component.onFilter(); // Active -> Inactive
      expect(component.selectedStatusFilter).toBe('Inactive');
    
      component.onFilter(); // Inactive -> All
      expect(component.selectedStatusFilter).toBe('All');
    });

    it('should reset filters on onReset()', () => {
      component.selectedStatusFilter = 'Inactive';
      component.onReset();
      expect(component.selectedStatusFilter).toBe('All');
      expect(component.currentPage).toBe(1);
    });

    it('should handle pagination correctly', () => {
      component.pageSize = 1;
      (component as any).applyAllFilters();
    
      expect(component.totalPages).toBe(3);
      expect(component.pagedUnits.length).toBe(1);
    
      component.nextPage();
      expect(component.currentPage).toBe(2);
      expect(component.pagedUnits[0].id).toBe('2');
    
      component.prevPage();
      expect(component.currentPage).toBe(1);
    });
  });
});
