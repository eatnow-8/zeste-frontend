import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ExpensesManagementComponent, ExpenseItem } from './expenses-management.component';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('ExpensesManagementComponent', () => {
  let component: ExpensesManagementComponent;
  let fixture: ComponentFixture<ExpensesManagementComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;

  const mockExpenses: ExpenseItem[] = [
    { id: 'EXP001', title: 'Power Bill', category: 'Utilities', amount: 500, date: new Date(), paymentMethod: 'Cash', vendor: 'Utility Co' },
    { id: 'EXP002', title: 'Office Supplies', category: 'Supplies', amount: 200, date: new Date(), paymentMethod: 'UPI', vendor: 'Stationery Shop' }
  ];

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    await TestBed.configureTestingModule({
      imports: [
        MatDialogModule,
        NoopAnimationsModule
      ],
      declarations: [ExpensesManagementComponent],
      providers: [
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ConfirmService, useValue: confirmSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ExpensesManagementComponent);
    component = fixture.componentInstance;
    
    // Manual seed
    (component as any).allExpenses = [...mockExpenses];
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should calculate pagination correctly', () => {
    component.pageSize = 1;
    (component as any).applyAllFilters();
    
    expect(component.totalPages).toBe(2);
    expect(component.pagedExpenses.length).toBe(1);
    
    component.nextPage();
    expect(component.currentPage).toBe(2);
    expect(component.pagedExpenses[0].id).toBe('EXP002');
  });

  it('should filter by search text', fakeAsync(() => {
    component.onSearchChange('Power');
    tick(301);
    fixture.detectChanges();
    
    expect(component.filteredExpenses.length).toBe(1);
    expect(component.filteredExpenses[0].title).toBe('Power Bill');
  }));

  it('should cycle through category filters on onFilter()', () => {
    // Categories: ['Utilities', 'Maintenance', 'Supplies', 'Rent', 'Salaries', 'Others']
    // Start at All
    component.onFilter(); // All -> Utilities
    expect(component.selectedCategoryFilter).toBe('Utilities');
    expect(component.filteredExpenses.length).toBe(1);
    
    component.onFilter(); // Utilities -> Maintenance
    expect(component.selectedCategoryFilter).toBe('Maintenance');
    expect(component.filteredExpenses.length).toBe(0);
  });

  it('should open modal to add expense', () => {
    const dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRefSpy.afterClosed.and.returnValue(of({ title: 'New Exp', category: 'Rent', amount: 1000 }));
    dialogSpy.open.and.returnValue(dialogRefSpy);

    component.onAddNewExpenses();

    expect(dialogSpy.open).toHaveBeenCalled();
    expect((component as any).allExpenses.length).toBe(3);
  });

  it('should delete expense after confirmation', () => {
    confirmSpy.confirmDelete.and.returnValue(of(true));
    
    component.onDeleteExpense('EXP001');

    expect(confirmSpy.confirmDelete).toHaveBeenCalled();
    expect((component as any).allExpenses.length).toBe(1);
  });

  it('should reset all filters on onReset()', () => {
    component.selectedCategoryFilter = 'Supplies';
    component.searchText = 'test';
    component.onReset();
    
    expect(component.selectedCategoryFilter).toBe('All');
    expect(component.searchText).toBe('');
    expect(component.filteredExpenses.length).toBe(2);
  });
});
