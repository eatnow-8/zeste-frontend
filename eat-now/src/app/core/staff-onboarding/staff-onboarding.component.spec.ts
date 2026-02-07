import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StaffOnboardingComponent } from './staff-onboarding.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';

describe('StaffOnboardingComponent', () => {
  let component: StaffOnboardingComponent;
  let fixture: ComponentFixture<StaffOnboardingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        StaffOnboardingComponent,
        HttpClientTestingModule,
        MatSnackBarModule
      ]
    })
      .compileComponents();

    fixture = TestBed.createComponent(StaffOnboardingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
