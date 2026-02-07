import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TenantManagementComponent } from './tenant-management.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';

describe('TenantManagementComponent', () => {
  let component: TenantManagementComponent;
  let fixture: ComponentFixture<TenantManagementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TenantManagementComponent,
        HttpClientTestingModule,
        MatSnackBarModule
      ]
    })
      .compileComponents();

    fixture = TestBed.createComponent(TenantManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
