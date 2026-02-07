import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OutletsComponent } from './outlets.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';

describe('OutletsComponent', () => {
  let component: OutletsComponent;
  let fixture: ComponentFixture<OutletsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        OutletsComponent,
        HttpClientTestingModule,
        MatSnackBarModule
      ]
    })
      .compileComponents();

    fixture = TestBed.createComponent(OutletsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
