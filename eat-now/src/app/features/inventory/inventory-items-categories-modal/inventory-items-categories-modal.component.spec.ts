import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { InventoryModule } from '../inventory.module';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InventoryItemsCategoriesModalComponent } from './inventory-items-categories-modal.component';

describe('InventoryItemsCategoriesModalComponent', () => {
  let component: InventoryItemsCategoriesModalComponent;
  let fixture: ComponentFixture<InventoryItemsCategoriesModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      // Import the declaring feature module so the template gets its real Material/Forms dependencies.
      imports: [InventoryModule, HttpClientTestingModule, NoopAnimationsModule, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
        { provide: MAT_DIALOG_DATA, useValue: {} }
      ],
      // Smoke test only: child components / material elements are not under test here.
      schemas: [NO_ERRORS_SCHEMA]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(InventoryItemsCategoriesModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
