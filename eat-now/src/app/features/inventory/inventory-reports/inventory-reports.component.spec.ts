import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { InventoryReportsComponent } from './inventory-reports.component';
import { ReactiveFormsModule, FormsModule, FormBuilder } from '@angular/forms';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ReportService } from '../../../shared/services/report.service';
import { MaterialModule } from '../../../material/material.module';

describe('InventoryReportsComponent', () => {
  let component: InventoryReportsComponent;
  let fixture: ComponentFixture<InventoryReportsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ReactiveFormsModule,
        FormsModule,
        MatSnackBarModule,
        NoopAnimationsModule,
        MaterialModule
      ],
      declarations: [InventoryReportsComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryReportsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should offer only report types the server can build', () => {
    expect(component.reportTypes.map(t => t.value)).toEqual(['stock', 'purchase', 'supplier', 'consumption']);
  });

  it('should send the selected type and drop an old preview when the type changes', () => {
    const spy = spyOn(TestBed.inject(ReportService), 'previewInventoryTable').and.returnValue(of({
      success: true, responseObject: { title: 't', subtitle: '', columns: [], records: [], totalCount: 0, summaryLines: [] }
    }) as never);
    component.onReportTypeChange('supplier');
    component.previewReport();
    expect(spy.calls.mostRecent().args[0]['reportType']).toBe('VENDOR_SPEND');
    expect(component.previewTable).not.toBeNull();
    component.onReportTypeChange('consumption');
    expect(component.previewTable).toBeNull();
  });
});
