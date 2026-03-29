import { TestBed } from '@angular/core/testing';
import { LayoutService } from './layout.service';

describe('LayoutService', () => {
  let service: LayoutService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LayoutService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize collapsed$ as false (expanded)', (done) => {
    service.collapsed$.subscribe(value => {
      expect(value).toBeFalse();
      done();
    });
  });

  it('isCollapsed should return false initially', () => {
    expect(service.isCollapsed).toBeFalse();
  });

  it('setCollapsed(true) should update collapsed$ to true', (done) => {
    service.setCollapsed(true);
    service.collapsed$.subscribe(value => {
      expect(value).toBeTrue();
      done();
    });
  });

  it('setCollapsed(false) should update collapsed$ to false', (done) => {
    service.setCollapsed(true);
    service.setCollapsed(false);
    service.collapsed$.subscribe(value => {
      expect(value).toBeFalse();
      done();
    });
  });

  it('toggle() should flip from false to true', () => {
    service.toggle();
    expect(service.isCollapsed).toBeTrue();
  });

  it('toggle() should flip from true to false', () => {
    service.setCollapsed(true);
    service.toggle();
    expect(service.isCollapsed).toBeFalse();
  });

  it('toggle() twice should return to original state', () => {
    const initial = service.isCollapsed;
    service.toggle();
    service.toggle();
    expect(service.isCollapsed).toBe(initial);
  });

  it('collapsed$ should emit on each setCollapsed() call', () => {
    const emissions: boolean[] = [];
    service.collapsed$.subscribe(v => emissions.push(v));

    service.setCollapsed(true);
    service.setCollapsed(false);
    service.setCollapsed(true);

    expect(emissions).toEqual([false, true, false, true]);
  });
});
