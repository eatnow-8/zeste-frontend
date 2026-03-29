import { TestBed } from '@angular/core/testing';
import { RoomConfigService } from './room-config.service';

describe('RoomConfigService', () => {
  let service: RoomConfigService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(RoomConfigService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize with 4 default room types', () => {
    const types = service.getRoomTypes();
    expect(types.length).toBe(4);
    expect(types.map(t => t.name)).toContain('Single');
    expect(types.map(t => t.name)).toContain('2 Share');
    expect(types.map(t => t.name)).toContain('3 Share');
    expect(types.map(t => t.name)).toContain('4 Share');
  });

  it('Single room type should have 1 bed', () => {
    const single = service.getRoomTypes().find(t => t.name === 'Single');
    expect(single?.beds).toBe(1);
  });

  it('4 Share room type should have 4 beds', () => {
    const fourShare = service.getRoomTypes().find(t => t.name === '4 Share');
    expect(fourShare?.beds).toBe(4);
  });

  it('should initialize with 3 default floors', () => {
    const floors = service.getFloors();
    expect(floors.length).toBe(3);
    expect(floors).toContain('Floor 1');
    expect(floors).toContain('Floor 2');
    expect(floors).toContain('Floor 3');
  });

  it('should initialize with 6 default amenities', () => {
    const amenities = service.getAmenities();
    expect(amenities.length).toBe(6);
    expect(amenities).toContain('WiFi');
    expect(amenities).toContain('AC');
  });

  it('setRoomTypes() should update room types', () => {
    const newTypes = [{ name: 'Suite', beds: 1 }, { name: 'Dormitory', beds: 8 }];
    service.setRoomTypes(newTypes);
    expect(service.getRoomTypes()).toEqual(newTypes);
  });

  it('setFloors() should update floors', () => {
    service.setFloors(['G', '1st', '2nd', 'Terrace']);
    expect(service.getFloors()).toEqual(['G', '1st', '2nd', 'Terrace']);
  });

  it('setAmenities() should update amenities', () => {
    service.setAmenities(['Pool', 'Gym', 'Parking']);
    expect(service.getAmenities()).toEqual(['Pool', 'Gym', 'Parking']);
  });

  it('getBedCountForRoomType() should return correct bed count', () => {
    expect(service.getBedCountForRoomType('Single')).toBe(1);
    expect(service.getBedCountForRoomType('2 Share')).toBe(2);
    expect(service.getBedCountForRoomType('4 Share')).toBe(4);
  });

  it('getBedCountForRoomType() should return 0 for unknown type', () => {
    expect(service.getBedCountForRoomType('Unknown Type')).toBe(0);
  });

  it('addRoomType() should add a new room type', () => {
    service.addRoomType({ name: 'Studio', beds: 1 });
    const types = service.getRoomTypes();
    expect(types.some(t => t.name === 'Studio')).toBeTrue();
  });

  it('addRoomType() should not add duplicate room types', () => {
    const initialCount = service.getRoomTypes().length;
    service.addRoomType({ name: 'Single', beds: 1 });
    expect(service.getRoomTypes().length).toBe(initialCount);
  });

  it('addFloor() should add a new floor', () => {
    service.addFloor('Rooftop');
    expect(service.getFloors()).toContain('Rooftop');
  });

  it('addFloor() should not add duplicate floors', () => {
    const initialCount = service.getFloors().length;
    service.addFloor('Floor 1');
    expect(service.getFloors().length).toBe(initialCount);
  });

  it('addAmenity() should add a new amenity', () => {
    service.addAmenity('Swimming Pool');
    expect(service.getAmenities()).toContain('Swimming Pool');
  });

  it('roomTypes$ observable should emit current types', (done) => {
    service.roomTypes$.subscribe(types => {
      expect(types.length).toBeGreaterThan(0);
      done();
    });
  });

  it('floors$ observable should emit current floors', (done) => {
    service.floors$.subscribe(floors => {
      expect(floors.length).toBeGreaterThan(0);
      done();
    });
  });

  it('setRoomTypes() should persist to localStorage', () => {
    service.setRoomTypes([{ name: 'VIP', beds: 1 }]);
    const stored = localStorage.getItem('roomTypes');
    expect(stored).toBeTruthy();
    expect(JSON.parse(stored!)).toEqual([{ name: 'VIP', beds: 1 }]);
  });
});
