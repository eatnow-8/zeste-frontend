import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import {
  DashboardActiveAlert,
  DashboardStockMovementRow,
  DashboardWarehouseCapacityRow,
  InvCriteria,
  InvResponse,
  InventoryBatch,
  InventoryStockRecord,
  NearestStockRequest,
  PurchaseOrderRecord,
  VendorMapping
} from './inventory.models';
import { newIdempotencyKey } from './idempotency';

/**
 * Units of measure. The backend has no units API: the list is the fixed enum
 * inventorycore src/main/java/com/toucan/inventory/enums/UOM.java (keep in sync).
 */
export type InventoryUom = 'NOS' | 'KG' | 'GRAM' | 'LTR' | 'ML' | 'METER' | 'CM' | 'BOX' | 'PACK';
export const INVENTORY_UOMS: { code: InventoryUom; name: string; description: string }[] = [
  { code: 'NOS', name: 'Numbers', description: 'Countable pieces' },
  { code: 'KG', name: 'Kilogram', description: 'Weight' },
  { code: 'GRAM', name: 'Gram', description: 'Weight' },
  { code: 'LTR', name: 'Liter', description: 'Liquid volume' },
  { code: 'ML', name: 'Millilitre', description: 'Liquid volume' },
  { code: 'METER', name: 'Meter', description: 'Length' },
  { code: 'CM', name: 'Centimetre', description: 'Length' },
  { code: 'BOX', name: 'Box', description: 'Box-based packaging' },
  { code: 'PACK', name: 'Pack', description: 'Packaged units' }
];

@Injectable({ providedIn: 'root' })
export class InventoryManagementService {
  constructor(private apiService: ApiService) {}

  // ─── WAREHOUSE ───────────────────────────────────────────────
  createWarehouse(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_CREATE, { requestObject: data });
  }

  updateWarehouse(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_UPDATE, { requestObject: data });
  }

  // Backend CommonRequestObject reads `page`/`size` (pageNo/pageSize are ignored).
  getAllWarehouses(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC', silent = false): Observable<any> {
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_GET_ALL, { page, size, sortField, sortOrder }, silent);
  }

  searchWarehouses(criteriaList: any[], page = 0, size = 10): Observable<any> {
    // Inventory search: paging, sort and criteria sit at the top level of the body (spec).
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_SEARCH, {
      requestObject: {}, page, size, sortField: 'warehouseName', sortOrder: 'ASC', criteriaList
    });
  }

  inquiryWarehouse(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_INQUIRY, { requestObject: { id } });
  }

  // ─── ITEM TYPE ────────────────────────────────────────────────
  /**
   * Adds the ready-made hostel categories (kitchen, housekeeping, toiletries...). Safe to call again.
   * The endpoint takes no body; an empty object is sent so the JSON content type stays valid.
   */
  seedDefaultItemTypes(): Observable<InvResponse<unknown>> {
    return this.apiService.doPost<InvResponse<unknown>>(APIPath.INV_ITEM_TYPE_SEED_DEFAULTS, {});
  }

  createItemType(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_TYPE_CREATE, { requestObject: data });
  }

  updateItemType(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_TYPE_UPDATE, { requestObject: data });
  }

  getAllItemTypes(page = 0, size = 10, sortOrder = 'DESC', silent = false): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_TYPE_GET_ALL, { page, size, sortOrder }, silent);
  }

  searchItemTypes(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_TYPE_SEARCH, { page, size, sortField: 'createdAt', sortOrder: 'DESC', criteriaList });
  }

  inquiryItemType(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_TYPE_INQUIRY, { requestObject: { id } });
  }

  // ─── ITEM ─────────────────────────────────────────────────────
  createItem(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_CREATE, { requestObject: data });
  }

  updateItem(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_UPDATE, { requestObject: data });
  }

  getAllItems(page = 0, size = 10, sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_GET_ALL, { page, size, sortOrder });
  }

  searchItems(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_SEARCH, { page, size, sortField: 'createdAt', sortOrder: 'DESC', criteriaList });
  }

  inquiryItem(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_INQUIRY, { requestObject: { id } });
  }

  deleteItem(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_ITEM_DELETE, { requestObject: { id } });
  }

  // ─── STOCK ────────────────────────────────────────────────────
  createStock(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_CREATE, { requestObject: data });
  }

  updateStock(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_UPDATE, { requestObject: data });
  }

  getAllStocks(page = 0, size = 10, sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_GET_ALL, { page, size, sortOrder });
  }

  searchStocks(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_SEARCH, { page, size, criteriaList });
  }

  inquiryStock(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_INQUIRY, { requestObject: { id } });
  }

  /** Nearest store holding the item (Inventory > Issue stock). Silent by default: it is only a suggestion. */
  getNearestInventoryStock(req: NearestStockRequest, silent = true): Observable<InvResponse<InventoryStockRecord | null>> {
    return this.apiService.doPost<InvResponse<InventoryStockRecord | null>>(
      APIPath.INV_STOCK_NEAREST, { requestObject: req }, silent);
  }

  // ─── STOCK MOVEMENT ───────────────────────────────────────────
  /**
   * Callers should pass one idempotencyKey per form submit (reused on retry of the same submit).
   * A key is generated here as a safety net so the request never goes out without one.
   */
  moveStock(data: any): Observable<any> {
    const requestObject = data?.idempotencyKey ? data : { ...data, idempotencyKey: newIdempotencyKey() };
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_MOVE, { requestObject });
  }

  updateStockMovementStatus(id: string, status: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_UPDATE_STATUS, { requestObject: { id, status } });
  }

  getAllStockMovements(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_GET_ALL, { requestObject: {}, page, size, sortField, sortOrder });
  }

  searchStockMovements(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_SEARCH, { page, size, criteriaList });
  }

  inquiryStockMovement(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_INQUIRY, { requestObject: { id } });
  }

  // ─── OUT OF STOCK ─────────────────────────────────────────────
  updateOutOfStock(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_OUT_OF_STOCK_UPDATE, { requestObject: data });
  }

  getAllOutOfStock(page = 0, size = 10, sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_OUT_OF_STOCK_GET_ALL, { page, size, sortOrder });
  }

  searchOutOfStock(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_OUT_OF_STOCK_SEARCH, { page, size, criteriaList });
  }

  inquiryOutOfStock(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_OUT_OF_STOCK_INQUIRY, { requestObject: { id } });
  }

  // ─── PURCHASE ORDERS ──────────────────────────────────────────
  createPurchaseOrder(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_CREATE, { requestObject: data });
  }

  /** Pass `silent` when the caller handles errors itself (receiving: 409 double-receive, over-capacity). */
  updatePurchaseOrder(data: any, silent = false): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_UPDATE, { requestObject: data }, silent);
  }

  getAllPurchaseOrders(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_GET_ALL, { requestObject: {}, page, size, sortField, sortOrder });
  }

  searchPurchaseOrders(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_SEARCH, { requestObject: {}, page, size, criteriaList });
  }

  inquiryPurchaseOrder(id: string, silent = false): Observable<InvResponse<PurchaseOrderRecord>> {
    return this.apiService.doPost<InvResponse<PurchaseOrderRecord>>(APIPath.INV_PURCHASE_ORDER_INQUIRY, { requestObject: { id } }, silent);
  }

  requestPartialFulfillment(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_REQUEST_PARTIAL, { requestObject: data });
  }

  vendorUpdateOrder(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_VENDOR_UPDATE, { requestObject: data });
  }

  approveFulfillmentRequest(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_APPROVE_FULFILLMENT, { requestObject: { id } });
  }

  // ─── LEFTOVER PURCHASE ORDER ──────────────────────────────────
  getAllLeftoverPOs(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_LEFTOVER_PO_GET_ALL, { requestObject: {}, page, size, sortField, sortOrder });
  }

  searchLeftoverPOs(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_LEFTOVER_PO_SEARCH, { page, size, criteriaList });
  }

  // ─── PARTIAL PURCHASE ORDER ───────────────────────────────────
  getAllPartialPOs(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PARTIAL_PO_GET_ALL, { page, size, sortField, sortOrder });
  }

  searchPartialPOs(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PARTIAL_PO_SEARCH, { page, size, criteriaList });
  }

  // ─── VENDOR ───────────────────────────────────────────────
  createVendor(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_CREATE, { requestObject: data });
  }

  updateVendor(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_UPDATE, { requestObject: data });
  }

  getAllVendors(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC', silent = false): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_GET_ALL, { page, size, sortField, sortOrder }, silent);
  }

  searchVendors(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_SEARCH, {
      requestObject: {}, page, size, sortField: 'vendorName', sortOrder: 'ASC', criteriaList
    });
  }

  inquiryVendor(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_INQUIRY, { requestObject: { id } });
  }

  // ─── VENDOR MAPPING ──────────────────────────────────────────
  searchVendorMappings(criteriaList: any[], page = 0, size = 50, sortField = 'createdAt', sortOrder: 'ASC' | 'DESC' = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_MAPPING_SEARCH, {
      requestObject: {}, page, size: Math.min(size, 50), sortField, sortOrder, criteriaList
    });
  }

  getAllVendorMappings(page = 0, size = 20, sortField = 'createdAt', sortOrder: 'ASC' | 'DESC' = 'DESC'): Observable<InvResponse<VendorMapping[]>> {
    return this.apiService.doPost<InvResponse<VendorMapping[]>>(APIPath.INV_VENDOR_MAPPING_GET_ALL, {
      requestObject: {}, page, size: Math.min(size, 500), sortField, sortOrder
    });
  }

  inquiryVendorMapping(id: string): Observable<InvResponse<VendorMapping>> {
    return this.apiService.doPost<InvResponse<VendorMapping>>(APIPath.INV_VENDOR_MAPPING_INQUIRY, { requestObject: { id } });
  }

  // ─── INVENTORY BATCH (expiry) ─────────────────────────────────
  getAllBatches(page = 0, size = 20, sortField = 'createdAt', sortOrder: 'ASC' | 'DESC' = 'DESC'): Observable<InvResponse<InventoryBatch[]>> {
    return this.apiService.doPost<InvResponse<InventoryBatch[]>>(APIPath.INV_BATCH_GET_ALL, {
      requestObject: {}, page, size: Math.min(size, 500), sortField, sortOrder
    });
  }

  searchBatches(criteriaList: InvCriteria[], page = 0, size = 20, sortField = 'createdAt', sortOrder: 'ASC' | 'DESC' = 'DESC'): Observable<InvResponse<InventoryBatch[]>> {
    return this.apiService.doPost<InvResponse<InventoryBatch[]>>(APIPath.INV_BATCH_SEARCH, {
      requestObject: {}, page, size: Math.min(size, 50), sortField, sortOrder, criteriaList
    });
  }

  inquiryBatch(id: string): Observable<InvResponse<InventoryBatch>> {
    return this.apiService.doPost<InvResponse<InventoryBatch>>(APIPath.INV_BATCH_INQUIRY, { requestObject: { id } });
  }

  // ─── INVENTORY DASHBOARD ──────────────────────────────────────
  getDashboardSummary(period?: string, date?: string, silent = false): Observable<any> {
    const requestObject: any = {};
    if (period) requestObject.period = period;
    if (date) requestObject.date = date;
    return this.apiService.doPost(APIPath.INV_DASHBOARD_SUMMARY, { requestObject }, silent);
  }

  getRecentPurchaseOrdersForDashboard(limit = 5, silent = false): Observable<any> {
    return this.apiService.doPost(APIPath.INV_DASHBOARD_RECENT_PURCHASE_ORDERS, { requestObject: { limit } }, silent);
  }

  /** IN vs OUT totals per time bucket for the chosen period. */
  getDashboardStockMovements(period?: string, silent = true): Observable<InvResponse<DashboardStockMovementRow[] | Record<string, unknown>>> {
    const requestObject: { period?: string } = {};
    if (period) requestObject.period = period;
    return this.apiService.doPost<InvResponse<DashboardStockMovementRow[] | Record<string, unknown>>>(
      APIPath.INV_DASHBOARD_STOCK_MOVEMENTS, { requestObject }, silent);
  }

  /** Available quantity against max capacity per store. */
  getDashboardWarehouseCapacity(silent = true): Observable<InvResponse<DashboardWarehouseCapacityRow[]>> {
    return this.apiService.doPost<InvResponse<DashboardWarehouseCapacityRow[]>>(
      APIPath.INV_DASHBOARD_WAREHOUSE_CAPACITY, { requestObject: {} }, silent);
  }

  /** Open low-stock / out-of-stock alerts. */
  getDashboardActiveAlerts(silent = true): Observable<InvResponse<DashboardActiveAlert[] | { items?: DashboardActiveAlert[] }>> {
    return this.apiService.doPost<InvResponse<DashboardActiveAlert[] | { items?: DashboardActiveAlert[] }>>(
      APIPath.INV_DASHBOARD_ACTIVE_ALERTS, { requestObject: {} }, silent);
  }

  // ─── VENDOR DASHBOARD ────────────────────────────────────────
  getVendorDashboardSummary(vendorId: string): Observable<any> {
    return this.apiService.doPost(APIPath.VENDOR_DASHBOARD_SUMMARY, { requestObject: { vendorId } });
  }

  getVendorRecentOrders(vendorId: string): Observable<any> {
    return this.apiService.doPost(APIPath.VENDOR_DASHBOARD_RECENT_ORDERS, { requestObject: { vendorId } });
  }

  getVendorStatusBreakdown(vendorId: string): Observable<any> {
    return this.apiService.doPost(APIPath.VENDOR_DASHBOARD_STATUS_BREAKDOWN, { requestObject: { vendorId } });
  }

  getVendorDashboardPartialOrders(vendorId: string): Observable<any> {
    return this.apiService.doPost(APIPath.VENDOR_DASHBOARD_PARTIAL_ORDERS, { requestObject: { vendorId } });
  }

  getVendorItemMappings(vendorId: string): Observable<any> {
    return this.apiService.doPost(APIPath.VENDOR_DASHBOARD_ITEM_MAPPINGS, { requestObject: { vendorId } });
  }
}
