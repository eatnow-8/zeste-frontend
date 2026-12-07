import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InventorySuppliersModalComponent } from './inventory-suppliers-modal.component';

describe('InventorySuppliersModalComponent', () => {
  let component: InventorySuppliersModalComponent;
  let fixture: ComponentFixture<InventorySuppliersModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [InventorySuppliersModalComponent],
      imports: [HttpClientTestingModule, NoopAnimationsModule, FormsModule],
      providers: [
        provideRouter([]),
        { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
        { provide: MAT_DIALOG_DATA, useValue: {} }
      ],
      // Smoke test only: child components / material elements are not under test here.
      schemas: [NO_ERRORS_SCHEMA]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(InventorySuppliersModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
