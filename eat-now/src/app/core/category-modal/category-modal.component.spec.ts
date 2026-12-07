import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { CategoryModalComponent } from './category-modal.component';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { EncryptionService } from '../../shared/services/encryption.service';
import { ApiService } from '../../common-library/services/api.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { Categories } from '../../common-library/model';
import { FileService } from '../../shared/services/file.service';

describe('CategoryModalComponent', () => {
  let component: CategoryModalComponent;
  let fixture: ComponentFixture<CategoryModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<CategoryModalComponent>>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let encryptionSpy: jasmine.SpyObj<EncryptionService>;
  let fileSpy: jasmine.SpyObj<FileService>;

  const mockCategoryData: Categories = {
    id: '',
    categoryName: 'Test Category',
    description: 'Test Description',
    status: 'active'
  } as any;

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', [
      'close',
      'removePanelClass',
      'addPanelClass'
    ]);
    apiSpy = jasmine.createSpyObj('ApiService', ['doPost', 'getDynamic', 'postDynamic', 'openSnackBar']);
    encryptionSpy = jasmine.createSpyObj('EncryptionService', ['encrypt', 'decrypt']);
    fileSpy = jasmine.createSpyObj('FileService', ['uploadFiles']);

    apiSpy.doPost.and.returnValue(of({ success: true, message: 'Category created' }));

    await TestBed.configureTestingModule({
      imports: [CategoryModalComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: { type: 'Category' } },
        { provide: EncryptionService, useValue: encryptionSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: FileService, useValue: fileSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(CategoryModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── Component Creation ───────────────────────────────────────────────────────

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── Initialization ───────────────────────────────────────────────────────────

  it('should expose injected dialog data', () => {
    expect(component.data).toEqual({ type: 'Category' });
  });

  it('should initialize dataObj as a new Categories instance', () => {
    expect(component.dataObj).toBeTruthy();
  });

  it('should initialize id as null', () => {
    expect(component.id).toBeNull();
  });

  it('should initialize uploadedImage as null', () => {
    expect(component.uploadedImage).toBeNull();
  });

  // ─── dialogClose ─────────────────────────────────────────────────────────────

  it('should remove animation panel class on dialogClose()', (done) => {
    component.dialogClose();
    expect(dialogRefSpy.removePanelClass).toHaveBeenCalledWith('custom-dialog-animation');
    expect(dialogRefSpy.addPanelClass).toHaveBeenCalledWith('custom-dialog-close-animation');
    setTimeout(() => {
      expect(dialogRefSpy.close).toHaveBeenCalled();
      done();
    }, 300);
  });

  // ─── uploadFile ───────────────────────────────────────────────────────────────

  it('should read file and set uploadedImage on uploadFile()', (done) => {
    const mockFile = new File(['(png content)'], 'test.png', { type: 'image/png' });
    const mockEvent = {
      target: { files: [mockFile] }
    } as unknown as Event;

    // Spy on FileReader
    const originalFileReader = window.FileReader;
    const mockReader = {
      onload: null as any,
      readAsDataURL: function (_file: File) {
        this.onload({ target: { result: 'data:image/png;base64,abc123' } });
      }
    };
    spyOn(window as any, 'FileReader').and.returnValue(mockReader);

    component.uploadFile(mockEvent);

    expect(component.uploadedImage).toBe('data:image/png;base64,abc123');
    (window as any).FileReader = originalFileReader;
    done();
  });

  it('should not set uploadedImage when no file is provided in event', () => {
    const mockEvent = { target: { files: [] } } as unknown as Event;
    component.uploadFile(mockEvent);
    expect(component.uploadedImage).toBeNull();
  });

  // ─── createCategory ───────────────────────────────────────────────────────────

  it('should upload the selected image first and send its stored path on createCategory()', fakeAsync(() => {
    fileSpy.uploadFiles.and.returnValue(of({ success: true, data: ['uploads/snacks.png'] } as any));
    const file = new File(['png'], 'snacks.png', { type: 'image/png' });
    component.uploadFile({ target: { files: [file] } } as unknown as Event);
    component.dataObj = { categoryName: 'Snacks', description: 'Snack items' } as any;

    component.createCategory();
    flushMicrotasks();

    expect(fileSpy.uploadFiles).toHaveBeenCalledWith([file]);
    expect(apiSpy.doPost).toHaveBeenCalledWith(
      jasmine.any(String),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          categoryName: 'Snacks',
          image: 'uploads/snacks.png'
        })
      })
    );
  }));

  it('should close dialog with payload when createCategory API returns success', fakeAsync(() => {
    apiSpy.doPost.and.returnValue(of({ success: true, message: 'Created' }));
    component.dataObj = { categoryName: 'Lunch', description: 'Lunch items' } as any;

    component.createCategory();
    flushMicrotasks();

    expect(dialogRefSpy.close).toHaveBeenCalledWith(
      jasmine.objectContaining({ categoryName: 'Lunch' })
    );
    expect(component.isSaving).toBeFalse();
  }));

  it('should not close dialog when createCategory API returns success:false', fakeAsync(() => {
    apiSpy.doPost.and.returnValue(of({ success: false, message: 'Creation failed' }));
    component.dataObj = { categoryName: 'Test', description: 'Test desc' } as any;

    component.createCategory();
    flushMicrotasks();

    expect(dialogRefSpy.close).not.toHaveBeenCalled();
  }));

  it('should send an empty image path when no image was selected', fakeAsync(() => {
    component.dataObj = { categoryName: 'Breakfast', description: 'Morning meal' } as any;

    component.createCategory();
    flushMicrotasks();

    expect(fileSpy.uploadFiles).not.toHaveBeenCalled();
    expect(apiSpy.doPost).toHaveBeenCalledWith(
      jasmine.any(String),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ image: '' })
      })
    );
  }));

  // ─── data with category pre-filled ───────────────────────────────────────────

  it('should expose category data when dialog data contains category', () => {
    // MAT_DIALOG_DATA is a shared object reference, so it can be filled in before creating a new instance.
    const data = TestBed.inject(MAT_DIALOG_DATA) as { type: string; category?: Categories };
    data.category = mockCategoryData;
    const fixture2 = TestBed.createComponent(CategoryModalComponent);
    fixture2.detectChanges();
    expect(fixture2.componentInstance.data.category).toEqual(mockCategoryData);
    fixture2.destroy();
  });
});
