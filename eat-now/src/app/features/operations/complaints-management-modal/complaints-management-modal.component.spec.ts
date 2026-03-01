import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ComplaintsManagementModalComponent } from './complaints-management-modal.component';

describe('ComplaintsManagementModalComponent', () => {
  let component: ComplaintsManagementModalComponent;
  let fixture: ComponentFixture<ComplaintsManagementModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ComplaintsManagementModalComponent]
    })
      .compileComponents();

    fixture = TestBed.createComponent(ComplaintsManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
