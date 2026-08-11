import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';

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

  getAllWarehouses(pageNo = 0, pageSize = 10, sortField = 'createdAt', sortOrder = 'DESC', silent = false): Observable<any> {
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_GET_ALL, { pageNo, pageSize, sortField, sortOrder }, silent);
  }

  searchWarehouses(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_SEARCH, {
      requestObject: { page, size, sortField: 'warehouseName', sortOrder: 'ASC', criteriaList }
    });
  }

  inquiryWarehouse(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_WAREHOUSE_INQUIRY, { requestObject: { id } });
  }

  // ─── ITEM TYPE ────────────────────────────────────────────────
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
    return this.apiService.doPost(APIPath.INV_ITEM_TYPE_SEARCH, { page, size, criteriaList });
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
    return this.apiService.doPost(APIPath.INV_ITEM_SEARCH, { page, size, criteriaList });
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

  // ─── STOCK MOVEMENT ───────────────────────────────────────────
  moveStock(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_MOVE, { requestObject: data });
  }

  updateStockMovementStatus(id: string, status: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_UPDATE_STATUS, { requestObject: { id, status } });
  }

  getAllStockMovements(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_STOCK_MOVEMENT_GET_ALL, { requestObject: { page, size, sortField, sortOrder } });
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

  updatePurchaseOrder(data: any): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_UPDATE, { requestObject: data });
  }

  getAllPurchaseOrders(page = 0, size = 10, sortField = 'createdAt', sortOrder = 'DESC'): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_GET_ALL, { requestObject: { page, size, sortField, sortOrder } });
  }

  searchPurchaseOrders(criteriaList: any[], page = 0, size = 10): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_SEARCH, { requestObject: { criteriaList, page, size } });
  }

  inquiryPurchaseOrder(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_PURCHASE_ORDER_INQUIRY, { requestObject: { id } });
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
    return this.apiService.doPost(APIPath.INV_LEFTOVER_PO_GET_ALL, { requestObject: { page, size, sortField, sortOrder } });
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
      requestObject: { page, size, sortField: 'name', sortOrder: 'ASC', criteriaList }
    });
  }

  inquiryVendor(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_INQUIRY, { requestObject: { id } });
  }

  deleteVendor(id: string): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_DELETE, { requestObject: { id } });
  }

  // ─── VENDOR MAPPING ──────────────────────────────────────────
  searchVendorMappings(criteriaList: any[], page = 0, size = 50): Observable<any> {
    return this.apiService.doPost(APIPath.INV_VENDOR_MAPPING_SEARCH, { page, size, criteriaList });
  }

  // ─── INVENTORY DASHBOARD ──────────────────────────────────────
  getDashboardSummary(period?: string, date?: string): Observable<any> {
    const requestObject: any = {};
    if (period) requestObject.period = period;
    if (date) requestObject.date = date;
    return this.apiService.doPost(APIPath.INV_DASHBOARD_SUMMARY, { requestObject });
  }

  getRecentPurchaseOrdersForDashboard(limit = 5): Observable<any> {
    return this.apiService.doPost(APIPath.INV_DASHBOARD_RECENT_PURCHASE_ORDERS, { requestObject: { limit } });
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
