import { TestBed } from '@angular/core/testing';
import { InventoryService, Unit, Category, InventoryItem, Movement } from './inventory.service';

describe('InventoryService', () => {
  let service: InventoryService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [InventoryService]
    });
    service = TestBed.inject(InventoryService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('Unit Management', () => {
    it('should have default units on initialization', (done) => {
      service.units$.subscribe(units => {
        expect(units.length).toBeGreaterThan(0);
        expect(units.some(u => u.name === 'Pieces')).toBeTrue();
        done();
      });
    });

    it('should add a new unit', (done) => {
      const newUnit: Omit<Unit, 'id' | 'createdAt'> = {
        name: 'Grams',
        shortName: 'g',
        description: 'Weight in grams',
        isActive: true
      };

      service.addUnit(newUnit);

      service.units$.subscribe(units => {
        const added = units.find(u => u.name === 'Grams');
        expect(added).toBeTruthy();
        expect(added?.shortName).toBe('g');
        expect(added?.id).toBeTruthy();
        done();
      });
    });

    it('should update an existing unit', (done) => {
      service.updateUnit('1', { name: 'Updated Pieces' });

      service.units$.subscribe(units => {
        const updated = units.find(u => u.id === '1');
        expect(updated?.name).toBe('Updated Pieces');
        done();
      });
    });

    it('should delete a unit', (done) => {
      service.deleteUnit('1');

      service.units$.subscribe(units => {
        expect(units.find(u => u.id === '1')).toBeFalsy();
        done();
      });
    });
  });

  describe('Category Management', () => {
    it('should add a new category', (done) => {
      const newCat: Omit<Category, 'id' | 'createdAt'> = {
        name: 'Electronics',
        description: 'Electronic gadgets',
        parentId: null,
        isActive: true
      };

      service.addCategory(newCat);

      service.categories$.subscribe(cats => {
        expect(cats.some(c => c.name === 'Electronics')).toBeTrue();
        done();
      });
    });
  });

  describe('Item & Stock Management', () => {
    const testItem: Omit<InventoryItem, 'id' | 'createdAt' | 'currentStock'> = {
      name: 'Test Product',
      categoryId: '1',
      unitId: '1',
      sku: 'TP-001',
      minStockLevel: 5,
      costPrice: 100,
      description: 'Test description',
      imageUrl: '',
      isActive: true
    };

    it('should add a new item with 0 initial stock', (done) => {
      service.addItem(testItem);

      service.items$.subscribe(items => {
        const item = items.find(i => i.name === 'Test Product');
        expect(item).toBeTruthy();
        expect(item?.currentStock).toBe(0);
        done();
      });
    });

    it('should update stock correctly on Movement IN', (done) => {
      // First add an item
      service.addItem(testItem);
      let itemId = '';
      
      service.items$.subscribe(items => {
        itemId = items[0].id;
      });

      const movement: Omit<Movement, 'id'> = {
        itemId: itemId,
        type: 'IN',
        quantity: 10,
        date: new Date(),
        reason: 'Restock',
        reference: 'REF-001',
        performedBy: 'Admin',
        notes: ''
      };

      service.addMovement(movement);

      service.items$.subscribe(items => {
        const item = items.find(i => i.id === itemId);
        expect(item?.currentStock).toBe(10);
        done();
      });
    });

    it('should update stock correctly on Movement OUT', (done) => {
      service.addItem(testItem);
      let itemId = '';
      service.items$.subscribe(items => itemId = items[0].id);

      // Stock In 10
      service.addMovement({
        itemId, type: 'IN', quantity: 10, date: new Date(),
        reason: 'In', reference: '1', performedBy: 'A', notes: ''
      });

      // Stock Out 4
      service.addMovement({
        itemId, type: 'OUT', quantity: 4, date: new Date(),
        reason: 'Out', reference: '2', performedBy: 'A', notes: ''
      });

      service.items$.subscribe(items => {
        const item = items.find(i => i.id === itemId);
        expect(item?.currentStock).toBe(6);
        done();
      });
    });

    it('should not allow negative stock (Math.max(0, newStock))', (done) => {
      service.addItem(testItem);
      let itemId = '';
      service.items$.subscribe(items => itemId = items[0].id);

      // Attempt to take out 50 when we have 0
      service.addMovement({
        itemId, type: 'OUT', quantity: 50, date: new Date(),
        reason: 'Out', reference: '3', performedBy: 'A', notes: ''
      });

      service.items$.subscribe(items => {
        const item = items.find(i => i.id === itemId);
        expect(item?.currentStock).toBe(0);
        done();
      });
    });
  });

  describe('Reporting', () => {
    it('should correctly identify low stock items', () => {
      service.addItem({
        name: 'Low Stock Item', categoryId: '1', unitId: '1', sku: 'L1',
        minStockLevel: 10, costPrice: 50, description: '', imageUrl: '', isActive: true
      });
      // Initial stock is 0, which is <= minStockLevel (10)

      const lowStock = service.getLowStockItems();
      expect(lowStock.some(i => i.name === 'Low Stock Item')).toBeTrue();
    });

    it('should calculate total stock value correctly', () => {
      const itemsSub = (service as any).itemsSubject;
      itemsSub.next([
        { name: 'A', currentStock: 10, costPrice: 5 } as InventoryItem,
        { name: 'B', currentStock: 2, costPrice: 50 } as InventoryItem
      ]);

      const totalValue = service.getTotalStockValue();
      expect(totalValue).toBe(10 * 5 + 2 * 50); // 50 + 100 = 150
    });
  });
});
