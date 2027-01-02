/**
 * Typed models for the inventory endpoints added in the v2 integration
 * (batches, nearest stock, dashboard widgets, vendor mapping reads, category seeding).
 * Field names mirror the `res` examples in the inventory API spec.
 */

/** Common inventory envelope (`/api/v1/inv/*`). */
export interface InvResponse<T> {
  success: boolean;
  message?: string;
  responseObject: T;
  statusCode?: number;
  totalCount?: number;
}

export interface InvCriteria {
  field: string;
  operator: 'LIKE' | 'EQUALS' | 'IN' | 'GT' | 'LT' | 'GTE' | 'LTE' | string;
  value: unknown;
}

export interface InvPageRequest {
  page: number;
  size: number;
  sortField?: string;
  sortOrder?: 'ASC' | 'DESC';
}

// ─── Batches ──────────────────────────────────────────────────
export type InventoryBatchStatus = 'ACTIVE' | 'CONSUMED' | 'EXPIRED' | string;
export type InventoryBatchSourceType = 'PURCHASE_ORDER' | 'STOCK_MOVEMENT' | 'ADJUSTMENT' | string;

export interface InventoryBatch {
  id: string;
  clientId?: string;
  childClientId?: string;
  batchNumber: string;
  stockId?: string;
  itemId: string;
  itemName?: string;
  itemTypeId?: string;
  itemTypeName?: string;
  warehouseId: string;
  warehouseName?: string;
  sourceType?: InventoryBatchSourceType;
  sourceId?: string;
  receivedQty: number;
  availableQty: number;
  reservedQty?: number;
  receivedAt?: string;
  expiryDate?: string | null;
  status?: InventoryBatchStatus;
  unitCost?: number;
  sourceKey?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ─── Stock ────────────────────────────────────────────────────
export interface InventoryStockRecord {
  id: string;
  itemId: string;
  itemName?: string;
  itemTypeId?: string;
  itemTypeName?: string;
  warehouseId: string;
  warehouseName?: string;
  uom?: string;
  availableQty: number;
  reservedQty?: number;
  damagedQty?: number;
  rtoQty?: number;
  minCapacity?: number;
  maxCapacity?: number;
  updatedAt?: string;
}

/** NearestStockRequest: coordinates are optional; without them the backend picks by stock only. */
export interface NearestStockRequest {
  itemId: string;
  quantity?: number;
  latitude?: number;
  longitude?: number;
}

// ─── Stock movement ───────────────────────────────────────────
export type StockMovementType = 'IN' | 'OUT' | 'TRANSFER' | 'ADJUST' | 'DAMAGE' | 'EXPIRED';
export type StockMovementPurpose =
  'KITCHEN' | 'HOUSEKEEPING' | 'ROOM' | 'COMPLAINT' | 'MAINTENANCE' | 'STAFF' | 'EVENT' | 'OTHER';
export const STOCK_MOVEMENT_PURPOSES: StockMovementPurpose[] =
  ['KITCHEN', 'HOUSEKEEPING', 'ROOM', 'COMPLAINT', 'MAINTENANCE', 'STAFF', 'EVENT', 'OTHER'];
/** Movement types the backend refuses without remarks. */
export const REMARKS_REQUIRED_TYPES: StockMovementType[] = ['ADJUST', 'DAMAGE'];

export interface StockMovementLine {
  itemId: string;
  warehouseId: string;
  toWarehouseId?: string;
  quantity: number;
}

export interface StockMovementRequest {
  type: StockMovementType;
  idempotencyKey: string;
  items: StockMovementLine[];
  referenceId?: string;
  remarks?: string;
  amount?: number;
  narration?: string;
  purpose?: StockMovementPurpose;
  purposeRefId?: string;
  purposeRefName?: string;
}

export interface BatchConsumption {
  batchId: string;
  batchNumber?: string;
  quantity: number;
  expiryDate?: string | null;
}

// ─── Dashboard widgets ────────────────────────────────────────
/** One row of dashboard/stock-movements. The backend groups by time bucket; rows may be per type or pivoted. */
export interface DashboardStockMovementRow {
  _id?: string | { timeBucket?: string; type?: string };
  timeBucket?: string;
  period?: string;
  type?: 'IN' | 'OUT' | string;
  total?: number;
  IN?: number;
  OUT?: number;
}

export interface DashboardMovementBucket {
  label: string;
  inQty: number;
  outQty: number;
}

export interface DashboardWarehouseCapacityRow {
  _id?: string;
  warehouseId?: string;
  warehouseName?: string;
  availableQty: number;
  maxCapacity: number;
}

export interface DashboardActiveAlert {
  id?: string;
  _id?: string;
  itemId?: string;
  itemName?: string;
  itemTypeName?: string;
  warehouseId?: string;
  warehouseName?: string;
  currentQty?: number;
  minCapacity?: number;
  status?: string;
  type?: string;
  message?: string;
  alertCreatedAt?: string;
  createdAt?: string;
}

// ─── Vendor mapping ───────────────────────────────────────────
export interface VendorMapping {
  id: string;
  clientId?: string;
  childClientId?: string;
  vendorId: string;
  vendorName?: string;
  itemId: string;
  itemName?: string;
  warehouseId: string;
  warehouseName?: string;
  unitPrice?: number;
  createdAt?: string;
}

// ─── Purchase order (inquiry subset used by receiving) ────────
export interface PurchaseOrderRecord {
  id: string;
  poNumber?: string;
  status: string;
  amount?: number;
  narration?: string;
  remarks?: string;
  receivedAt?: string;
  receivedBy?: string;
  items?: { itemId: string; itemName?: string; orderedQty: number; receivedQty?: number }[];
}
