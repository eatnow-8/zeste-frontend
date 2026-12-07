import { TestBed } from '@angular/core/testing';

import { BedsService } from './beds.service';
import { ApiService } from '../../common-library/services/api.service';

describe('BedsService', () => {
  let service: BedsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['doPost', 'openSnackBar']) }]
    });
    service = TestBed.inject(BedsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
