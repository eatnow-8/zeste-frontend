import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { ApiService } from '../../../common-library/services/api.service';
import { FileService } from '../../../shared/services/file.service';
import { ImportResult, TenantImportDialogComponent } from './tenant-import-dialog.component';

const result = (over: Partial<ImportResult>): ImportResult => ({
  rows: [], ready: 1, vacant: 0, skipped: 0, errors: 0, newRooms: 1, newBeds: 2, problem: null,
  residentsAdded: 0, loginsSent: 0, remaining: 0, ...over
});

describe('TenantImportDialogComponent', () => {
  let fixture: ComponentFixture<TenantImportDialogComponent>;
  let component: TenantImportDialogComponent;
  let api: jasmine.SpyObj<ApiService>;
  let close: jasmine.Spy;

  beforeEach(() => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['doPost']);
    close = jasmine.createSpy('close');
    TestBed.configureTestingModule({
      imports: [TenantImportDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: FileService, useValue: {} },
        { provide: MatDialogRef, useValue: { close } }
      ]
    });
    fixture = TestBed.createComponent(TenantImportDialogComponent);
    component = fixture.componentInstance;
  });

  const body = (call: number) => (api.doPost.calls.argsFor(call)[1] as any).requestObject;

  it('checks a file without saving it', () => {
    api.doPost.and.returnValue(of({ success: true, data: result({}) } as any));
    component.load('QUJD');
    fixture.detectChanges();
    expect(body(0)).toEqual({ content: 'QUJD', dryRun: true, sendLogins: false, loginsFrom: 0 });
    expect(component.canImport).toBeTrue();
    component.close();
    expect(close).toHaveBeenCalledWith(false);
  });

  it('keeps importing until no rows remain, then reports the total', () => {
    api.doPost.and.returnValues(
      of({ success: true, data: result({}) } as any),
      of({ success: true, data: result({ residentsAdded: 2, remaining: 1 }) } as any),
      of({ success: true, data: result({ residentsAdded: 1 }) } as any)
    );
    component.load('QUJD');
    component.import();
    expect(api.doPost.calls.count()).toBe(3);
    expect(body(2).dryRun).toBeFalse();
    expect(component.added).toBe(3);
    expect(component.finished).toBeTrue();
    component.close();
    expect(close).toHaveBeenCalledWith(true);
  });

  it('says why a file was refused and keeps Import disabled', () => {
    const problem = 'This file does not match the sample sheet. Download the sample and try again.';
    api.doPost.and.returnValue(of({ success: true, data: result({ problem, ready: 0 }) } as any));
    component.load('QUJD');
    fixture.detectChanges();
    expect(component.canImport).toBeFalse();
    expect(fixture.nativeElement.textContent).toContain(problem);
  });
});
