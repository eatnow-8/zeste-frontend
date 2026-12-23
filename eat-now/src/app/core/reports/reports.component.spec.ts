import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { ReportsComponent } from './reports.component';
import { ReportService } from '../../shared/services/report.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { LoginService } from '../../auth/login.service';

describe('ReportsComponent report list by role', () => {
  const open = (role: string) => {
    const reports = jasmine.createSpyObj('ReportService', ['getTemplates', 'listSavedReports', 'previewTable']);
    reports.getTemplates.and.returnValue(of({ success: true, data: [{ reportType: 'RESIDENT' }, { reportType: 'PLAN_REVENUE' }] }));
    reports.listSavedReports.and.returnValue(of({ success: true, data: [] }));
    reports.previewTable.and.returnValue(of({ success: false }));
    TestBed.configureTestingModule({
      imports: [ReportsComponent],
      providers: [
        { provide: ReportService, useValue: reports },
        { provide: LoginService, useValue: { hasAnyRole: (roles: string[]) => roles.includes(role) } },
        { provide: ConfirmService, useValue: {} },
        { provide: MatSnackBar, useValue: {} },
        { provide: MatDialog, useValue: {} }
      ]
    }).overrideTemplate(ReportsComponent, '');
    const fixture = TestBed.createComponent(ReportsComponent);
    fixture.detectChanges();
    return { component: fixture.componentInstance, reports };
  };

  it('gives the CEO platform reports only', () => {
    const { component, reports } = open('CEO');
    expect(component.reportTypes.map(t => t.value)).toEqual(['PLAN_REVENUE', 'SUBSCRIPTION', 'HOSTEL']);
    expect(reports.previewTable.calls.mostRecent().args[0].reportType).toBe('PLAN_REVENUE');
  });

  it('offers only the ready-made reports of the login', () => {
    expect(open('CEO').component.templates.map(t => t.reportType)).toEqual(['PLAN_REVENUE']);
    TestBed.resetTestingModule();
    expect(open('SUPER_ADMIN').component.templates.map(t => t.reportType)).toEqual(['RESIDENT']);
  });

  it('keeps the hostel reports for the owner', () => {
    const { component } = open('SUPER_ADMIN');
    expect(component.reportTypes.map(t => t.value)).not.toContain('PLAN_REVENUE');
    expect(component.selectedType.value).toBe('RESIDENT');
  });
});
