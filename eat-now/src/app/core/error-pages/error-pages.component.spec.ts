import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ErrorPagesComponent } from './error-pages.component';
import { ActivatedRoute, Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Observable, of, Subject } from 'rxjs';

describe('ErrorPagesComponent', () => {
  let component: ErrorPagesComponent;
  let fixture: ComponentFixture<ErrorPagesComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let paramsSubject: Subject<{ code: string }>;
  let routeStub: { params: Observable<{ code: string }> };

  function createWithCode(code: string) {
    routeStub.params = of({ code });
    const f = TestBed.createComponent(ErrorPagesComponent);
    f.detectChanges();
    return f.componentInstance;
  }

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    paramsSubject = new Subject();
    routeStub = { params: of({ code: '404' }) };

    await TestBed.configureTestingModule({
      imports: [ErrorPagesComponent, NoopAnimationsModule],
      providers: [
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ErrorPagesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── Component Creation ───────────────────────────────────────────────────────

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit with route params ───────────────────────────────────────────────

  it('should set 404 error info when route param code is "404"', () => {
    expect(component.errorInfo.code).toBe('404');
    expect(component.errorInfo.title).toBe('Page Not Found');
    expect(component.errorInfo.illustration).toContain('error_404.png');
  });

  it('should set 500 error info when route param code is "500"', () => {
    const comp = createWithCode('500');
    expect(comp.errorInfo.code).toBe('500');
    expect(comp.errorInfo.title).toBe('Internal Server Error');
    expect(comp.errorInfo.illustration).toContain('error_500.png');
  });

  it('should set 403 error info when route param code is "403"', () => {
    const comp = createWithCode('403');
    expect(comp.errorInfo.code).toBe('403');
    expect(comp.errorInfo.title).toBe('Access Forbidden');
    expect(comp.errorInfo.illustration).toContain('error_403.png');
  });

  it('should set generic error for unknown route param code', () => {
    const comp = createWithCode('999');
    expect(comp.errorInfo.code).toBe('999');
    expect(comp.errorInfo.title).toBe('Something Went Wrong');
    expect(comp.errorInfo.message).toContain('unexpected error');
  });

  // ─── setErrorDetails ──────────────────────────────────────────────────────────

  it('should set 500 details on setErrorDetails("500")', () => {
    component.setErrorDetails('500');
    expect(component.errorInfo.code).toBe('500');
    expect(component.errorInfo.title).toBe('Internal Server Error');
    expect(component.errorInfo.message).toContain('working to fix');
    expect(component.errorInfo.illustration).toBe('assets/Images/errors/error_500.png');
  });

  it('should set 403 details on setErrorDetails("403")', () => {
    component.setErrorDetails('403');
    expect(component.errorInfo.code).toBe('403');
    expect(component.errorInfo.title).toBe('Access Forbidden');
    expect(component.errorInfo.message).toContain("don't have permission");
    expect(component.errorInfo.illustration).toBe('assets/Images/errors/error_403.png');
  });

  it('should set 404 details on setErrorDetails("404")', () => {
    component.setErrorDetails('404');
    expect(component.errorInfo.code).toBe('404');
    expect(component.errorInfo.title).toBe('Page Not Found');
    expect(component.errorInfo.message).toContain("doesn't exist");
    expect(component.errorInfo.illustration).toBe('assets/Images/errors/error_404.png');
  });

  it('should set "Something Went Wrong" title for unknown codes via default case', () => {
    component.setErrorDetails('503');
    expect(component.errorInfo.code).toBe('503');
    expect(component.errorInfo.title).toBe('Something Went Wrong');
    expect(component.errorInfo.message).toContain('unexpected error');
  });

  it('should use "404" as code when empty string is passed to setErrorDetails', () => {
    component.setErrorDetails('');
    // Empty string is falsy so falls through to default; code || '404' results in '404'
    expect(component.errorInfo.code).toBe('404');
  });

  it('should use illustration error_404.png for default/404 case', () => {
    component.setErrorDetails('404');
    expect(component.errorInfo.illustration).toBe('assets/Images/errors/error_404.png');
  });

  it('should use illustration error_404.png for unknown code (default case)', () => {
    component.setErrorDetails('777');
    expect(component.errorInfo.illustration).toBe('assets/Images/errors/error_404.png');
  });

  // ─── goHome ───────────────────────────────────────────────────────────────────

  it('should navigate to /core/dashboard on goHome()', () => {
    component.goHome();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  // ─── goBack ───────────────────────────────────────────────────────────────────

  it('should call window.history.back() on goBack()', () => {
    spyOn(window.history, 'back');
    component.goBack();
    expect(window.history.back).toHaveBeenCalled();
  });
});
