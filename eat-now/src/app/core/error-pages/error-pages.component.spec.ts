import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ErrorPagesComponent } from './error-pages.component';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

describe('ErrorPagesComponent', () => {
  let component: ErrorPagesComponent;
  let fixture: ComponentFixture<ErrorPagesComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [ErrorPagesComponent, NoopAnimationsModule],
      providers: [
        { provide: ActivatedRoute, useValue: { params: of({ code: '404' }) } },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ErrorPagesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set 404 error info as default', () => {
    expect(component.errorInfo.code).toBe('404');
    expect(component.errorInfo.title).toBe('Page Not Found');
  });

  it('should set 500 error details correctly', () => {
    component.setErrorDetails('500');
    expect(component.errorInfo.code).toBe('500');
    expect(component.errorInfo.title).toBe('Internal Server Error');
    expect(component.errorInfo.illustration).toContain('error_500.png');
  });

  it('should set 403 error details correctly', () => {
    component.setErrorDetails('403');
    expect(component.errorInfo.code).toBe('403');
    expect(component.errorInfo.title).toBe('Access Forbidden');
    expect(component.errorInfo.illustration).toContain('error_403.png');
  });

  it('should set 404 error details correctly', () => {
    component.setErrorDetails('404');
    expect(component.errorInfo.code).toBe('404');
    expect(component.errorInfo.title).toBe('Page Not Found');
  });

  it('should set generic error for unknown code', () => {
    component.setErrorDetails('999');
    expect(component.errorInfo.code).toBe('999');
    expect(component.errorInfo.title).toBe('Something Went Wrong');
  });

  it('should navigate to dashboard on goHome()', () => {
    component.goHome();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  it('should call window.history.back() on goBack()', () => {
    spyOn(window.history, 'back');
    component.goBack();
    expect(window.history.back).toHaveBeenCalled();
  });
});
