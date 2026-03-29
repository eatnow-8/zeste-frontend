import { TestBed } from '@angular/core/testing';
import { MaintenanceService } from './maintenance.service';

describe('MaintenanceService', () => {
  let service: MaintenanceService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MaintenanceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize with 4 default categories', () => {
    expect(service.config.categories.length).toBe(4);
    expect(service.config.categories).toContain('Air Conditioning');
    expect(service.config.categories).toContain('Plumbing');
    expect(service.config.categories).toContain('Electrical');
    expect(service.config.categories).toContain('Furniture');
  });

  it('should initialize with 4 default priorities', () => {
    expect(service.config.priorities.length).toBe(4);
    expect(service.config.priorities).toContain('Low');
    expect(service.config.priorities).toContain('Medium');
    expect(service.config.priorities).toContain('High');
    expect(service.config.priorities).toContain('Urgent');
  });

  it('config$ should emit default config on subscribe', (done) => {
    service.config$.subscribe(config => {
      expect(config.categories.length).toBe(4);
      expect(config.priorities.length).toBe(4);
      done();
    });
  });

  it('updateCategories() should replace categories', () => {
    const newCats = ['Painting', 'Roofing'];
    service.updateCategories(newCats);
    expect(service.config.categories).toEqual(newCats);
  });

  it('updateCategories() should emit updated config via config$', (done) => {
    const newCats = ['HVAC', 'Pest Control'];
    service.updateCategories(newCats);

    service.config$.subscribe(config => {
      expect(config.categories).toEqual(newCats);
      done();
    });
  });

  it('updatePriorities() should replace priorities', () => {
    const newPrios = ['Critical', 'Normal'];
    service.updatePriorities(newPrios);
    expect(service.config.priorities).toEqual(newPrios);
  });

  it('updatePriorities() should not affect categories', () => {
    const originalCats = [...service.config.categories];
    service.updatePriorities(['P1', 'P2']);
    expect(service.config.categories).toEqual(originalCats);
  });

  it('updateCategories() should not affect priorities', () => {
    const originalPrios = [...service.config.priorities];
    service.updateCategories(['Cat1', 'Cat2']);
    expect(service.config.priorities).toEqual(originalPrios);
  });
});
