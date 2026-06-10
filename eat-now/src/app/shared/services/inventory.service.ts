// inventory.service.ts
import { Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, Observable } from 'rxjs';

// ============ INTERFACES ============
export interface Unit {
  id: string;
  name: string;
  shortName: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  parentId: string | null;
  isActive: boolean;
  createdAt: Date;
}

export interface InventoryItem {
  id: string;
  name: string;
  categoryId: string;
  categoryName?: string;
  unitId: string;
  unitName?: string;
  sku: string;
  minStockLevel: number;
  currentStock: number;
  costPrice: number;
  description: string;
  imageUrl: string;
  isActive: boolean;
  createdAt: Date;
}

export interface Stock {
  id: string;
  itemId: string;
  itemName?: string;
  quantity: number;
  location: string;
  lastUpdated: Date;
}

export interface Movement {
  id: string;
  itemId: string;
  itemName?: string;
  type: 'IN' | 'OUT';
  quantity: number;
  date: Date;
  reason: string;
  reference: string;
  performedBy: string;
  notes: string;
}

export interface Vendor {
  id: string;
  name?: string;
  vendorName?: string;
  gst: string;
  contactPerson?: string;
  contactName?: string;
  phone: string;
  email: string;
  address: string;
  isActive: boolean;
  createdAt: Date;
  mappings?: { itemId: string; warehouseId: string }[];
}

export interface PurchaseOrderItem {
  itemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface PurchaseOrder {
  id: string;
  orderNumber: string;
  supplierId: string;
  supplierName?: string;
  items: PurchaseOrderItem[];
  orderDate: Date;
  expectedDate: Date;
  status: 'Draft' | 'Ordered' | 'Received' | 'Cancelled';
  totalAmount: number;
  notes: string;
  createdAt: Date;
}

export interface InventorySettings {
  enableAutoPurchaseOrder: boolean;
  lowStockThreshold: number;
  defaultUnitId: string;
  emailNotifications: boolean;
  notificationEmail: string;
}

@Injectable({
  providedIn: 'root'
})
export class InventoryService {
  [x: string]: any;
  
  // ============ DATA STORES ============
  private unitsSubject = new BehaviorSubject<Unit[]>([
    { id: '1', name: 'Pieces', shortName: 'pcs', description: 'Individual items', isActive: true, createdAt: new Date() },
    { id: '2', name: 'Kilograms', shortName: 'kg', description: 'Weight in kilograms', isActive: true, createdAt: new Date() },
    { id: '3', name: 'Liters', shortName: 'L', description: 'Volume in liters', isActive: true, createdAt: new Date() },
    { id: '4', name: 'Boxes', shortName: 'box', description: 'Box packaging', isActive: true, createdAt: new Date() },
    { id: '5', name: 'Packets', shortName: 'pkt', description: 'Packet packaging', isActive: true, createdAt: new Date() }
  ]);

  private categoriesSubject = new BehaviorSubject<Category[]>([
    { id: '1', name: 'Food & Beverages', description: 'All food items and drinks', parentId: null, isActive: true, createdAt: new Date() },
    { id: '2', name: 'Cleaning Supplies', description: 'Cleaning materials', parentId: null, isActive: true, createdAt: new Date() },
    { id: '3', name: 'Toiletries', description: 'Bathroom supplies', parentId: null, isActive: true, createdAt: new Date() },
    { id: '4', name: 'Stationery', description: 'Office supplies', parentId: null, isActive: true, createdAt: new Date() }
  ]);

  private itemsSubject = new BehaviorSubject<InventoryItem[]>([]);
  private stocksSubject = new BehaviorSubject<Stock[]>([]);
  private movementsSubject = new BehaviorSubject<Movement[]>([]);
  private vendorsSubject = new BehaviorSubject<Vendor[]>([]);
  private purchaseOrdersSubject = new BehaviorSubject<PurchaseOrder[]>([]);
  
  private settingsSubject = new BehaviorSubject<InventorySettings>({
    enableAutoPurchaseOrder: false,
    lowStockThreshold: 10,
    defaultUnitId: '1',
    emailNotifications: false,
    notificationEmail: ''
  });

  // ============ OBSERVABLES ============
  units$ = this.unitsSubject.asObservable();
  categories$ = this.categoriesSubject.asObservable();
  items$ = this.itemsSubject.asObservable();
  stocks$ = this.stocksSubject.asObservable();
  movements$ = this.movementsSubject.asObservable();
  vendors$ = this.vendorsSubject.asObservable();
  purchaseOrders$ = this.purchaseOrdersSubject.asObservable();
  settings$ = this.settingsSubject.asObservable();

  // ============ SIGNALS ============
  readonly unitsSignal: Signal<Unit[]> = toSignal(this.units$, { initialValue: [] as Unit[] });
  readonly categoriesSignal: Signal<Category[]> = toSignal(this.categories$, { initialValue: [] as Category[] });
  readonly itemsSignal: Signal<InventoryItem[]> = toSignal(this.items$, { initialValue: [] as InventoryItem[] });
  readonly vendorsSignal: Signal<Vendor[]> = toSignal(this.vendors$, { initialValue: [] as Vendor[] });
  readonly movementsSignal: Signal<Movement[]> = toSignal(this.movements$, { initialValue: [] as Movement[] });

  // ============ UNIT METHODS ============

  /**
   * Returns the active units list as an Observable for dropdown use.
   * BehaviorSubject already replays the latest value to new subscribers —
   * no additional shareReplay needed.
   */
  getAllUnitsForDropdown(): Observable<Unit[]> {
    return this.units$;
  }

  addUnit(unit: Omit<Unit, 'id' | 'createdAt'>): void {
    const units = this.unitsSubject.value;
    const newUnit: Unit = {
      ...unit,
      id: this.generateId(),
      createdAt: new Date()
    };
    this.unitsSubject.next([...units, newUnit]);
  }

  updateUnit(id: string, unit: Partial<Unit>): void {
    const units = this.unitsSubject.value.map(u => 
      u.id === id ? { ...u, ...unit } : u
    );
    this.unitsSubject.next(units);
  }

  deleteUnit(id: string): void {
    const units = this.unitsSubject.value.filter(u => u.id !== id);
    this.unitsSubject.next(units);
  }

  // ============ CATEGORY METHODS ============
  addCategory(category: Omit<Category, 'id' | 'createdAt'>): void {
    const categories = this.categoriesSubject.value;
    const newCategory: Category = {
      ...category,
      id: this.generateId(),
      createdAt: new Date()
    };
    this.categoriesSubject.next([...categories, newCategory]);
  }

  updateCategory(id: string, category: Partial<Category>): void {
    const categories = this.categoriesSubject.value.map(c => 
      c.id === id ? { ...c, ...category } : c
    );
    this.categoriesSubject.next(categories);
  }

  deleteCategory(id: string): void {
    const categories = this.categoriesSubject.value.filter(c => c.id !== id);
    this.categoriesSubject.next(categories);
  }

  // ============ ITEM METHODS ============
  addItem(item: Omit<InventoryItem, 'id' | 'createdAt' | 'currentStock'>): void {
    const items = this.itemsSubject.value;
    const newItem: InventoryItem = {
      ...item,
      id: this.generateId(),
      currentStock: 0,
      createdAt: new Date()
    };
    this.itemsSubject.next([...items, newItem]);
  }

  updateItem(id: string, item: Partial<InventoryItem>): void {
    const items = this.itemsSubject.value.map(i => 
      i.id === id ? { ...i, ...item } : i
    );
    this.itemsSubject.next(items);
  }

  deleteItem(id: string): void {
    const items = this.itemsSubject.value.filter(i => i.id !== id);
    this.itemsSubject.next(items);
  }

  // ============ MOVEMENT METHODS ============
  addMovement(movement: Omit<Movement, 'id'>): void {
    const movements = this.movementsSubject.value;
    const newMovement: Movement = {
      ...movement,
      id: this.generateId()
    };
    this.movementsSubject.next([...movements, newMovement]);
    
    // Update stock
    this.updateItemStock(movement.itemId, movement.type, movement.quantity);
  }

  private updateItemStock(itemId: string, type: 'IN' | 'OUT', quantity: number): void {
    const items = this.itemsSubject.value.map(item => {
      if (item.id === itemId) {
        const newStock = type === 'IN' 
          ? item.currentStock + quantity 
          : item.currentStock - quantity;
        return { ...item, currentStock: Math.max(0, newStock) };
      }
      return item;
    });
    this.itemsSubject.next(items);
  }

  // ============ VENDOR METHODS ============
  addVendor(vendor: Omit<Vendor, 'id' | 'createdAt'>): void {
    const vendors = this.vendorsSubject.value;
    const newVendor: Vendor = {
      ...vendor,
      id: this.generateId(),
      createdAt: new Date()
    };
    this.vendorsSubject.next([...vendors, newVendor]);
  }

  updateVendor(id: string, vendor: Partial<Vendor>): void {
    const vendors = this.vendorsSubject.value.map((s: Vendor) =>
      s.id === id ? { ...s, ...vendor } : s
    );
    this.vendorsSubject.next(vendors);
  }

  deleteVendor(id: string): void {
    const vendors = this.vendorsSubject.value.filter((s: Vendor) => s.id !== id);
    this.vendorsSubject.next(vendors);
  }

  // ============ PURCHASE ORDER METHODS ============
  addPurchaseOrder(order: Omit<PurchaseOrder, 'id' | 'orderNumber' | 'createdAt'>): void {
    const orders = this.purchaseOrdersSubject.value;
    const newOrder: PurchaseOrder = {
      ...order,
      id: this.generateId(),
      orderNumber: this.generateOrderNumber(),
      createdAt: new Date()
    };
    this.purchaseOrdersSubject.next([...orders, newOrder]);
  }

  updatePurchaseOrder(id: string, order: Partial<PurchaseOrder>): void {
    const orders = this.purchaseOrdersSubject.value.map(o => 
      o.id === id ? { ...o, ...order } : o
    );
    this.purchaseOrdersSubject.next(orders);
  }

  // ============ SETTINGS METHODS ============
  updateSettings(settings: Partial<InventorySettings>): void {
    const current = this.settingsSubject.value;
    this.settingsSubject.next({ ...current, ...settings });
  }

  getSettings(): InventorySettings {
    return this.settingsSubject.value;
  }

  // ============ REPORT METHODS ============
  getLowStockItems(): InventoryItem[] {
    const threshold = this.settingsSubject.value.lowStockThreshold;
    return this.itemsSubject.value.filter(item => item.currentStock <= item.minStockLevel);
  }

  getTotalStockValue(): number {
    return this.itemsSubject.value.reduce((total, item) => 
      total + (item.currentStock * item.costPrice), 0
    );
  }

  // ============ UTILITY METHODS ============
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private generateOrderNumber(): string {
    const date = new Date();
    const prefix = 'PO';
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}${year}${month}${random}`;
  }
}