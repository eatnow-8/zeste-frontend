/**
 * Room asset register (inventorycore `/api/v1/inv/assets/*`) models.
 * Derived from the spec examples in "Inventory: room assets".
 */

/**
 * Lifecycle status of a room asset. The spec example only shows `PENDING`; the other values are
 * the states implied by the endpoint notes (in store, placed in a room, under repair, disposed).
 * Kept open (`string`) so an unknown backend value still renders.
 */
export type RoomAssetStatus =
  | 'PENDING'
  | 'IN_STORE'
  | 'ASSIGNED'
  | 'IN_USE'
  | 'UNDER_REPAIR'
  | 'DISPOSED'
  | (string & Record<never, never>);

export type RoomAssetCondition = 'NEW' | 'GOOD' | 'FAIR' | 'POOR' | 'DAMAGED' | (string & Record<never, never>);

export type RoomAssetMaintenanceAction = 'REPAIR_STARTED' | 'REPAIRED' | 'CONDITION_CHANGED';

export interface RoomAsset {
  id: string;
  clientId?: string;
  childClientId?: string;
  assetTag?: string;
  name: string;
  category?: string;
  itemId?: string;
  serialNumber?: string;
  roomId?: string;
  roomNumber?: string;
  bedId?: string;
  bedNumber?: string;
  location?: string;
  status?: RoomAssetStatus;
  condition?: RoomAssetCondition;
  purchaseDate?: string;
  purchaseCost?: number;
  vendorId?: string;
  vendorName?: string;
  warrantyUntil?: string;
  maintenanceCostTotal?: number;
  lastMaintenanceAt?: string;
  notes?: string;
  history?: string[];
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Body of assets/create and assets/update (update also carries `id`). */
export interface RoomAssetSaveRequest {
  id?: string;
  name: string;
  category: string;
  assetTag?: string;
  serialNumber?: string;
  roomId?: string;
  roomNumber?: string;
  bedId?: string;
  bedNumber?: string;
  location?: string;
  condition?: RoomAssetCondition;
  purchaseDate?: string;
  purchaseCost?: number;
  vendorId?: string;
  warrantyUntil?: string;
  notes?: string;
}

export interface RoomAssetAssignRequest {
  id: string;
  toStore?: boolean;
  roomId?: string;
  roomNumber?: string;
  bedNumber?: string;
  bedId?: string;
  location?: string;
}

export interface RoomAssetMaintenanceRequest {
  id: string;
  action: RoomAssetMaintenanceAction;
  condition?: RoomAssetCondition;
  cost?: number;
  complaintId?: string;
  note?: string;
}

export interface RoomAssetDisposeRequest {
  id: string;
  reason: string;
}

export interface InvCriteria {
  field: string;
  operator: 'LIKE' | 'EQUALS' | 'IN' | 'GT' | 'LT' | (string & Record<never, never>);
  value: string | number | boolean | string[];
}

export interface InvResponse<T> {
  success: boolean;
  message?: string;
  responseObject?: T;
  statusCode?: number;
  totalCount?: number;
}

export type RoomAssetListResponse = InvResponse<RoomAsset[]>;
export type RoomAssetResponse = InvResponse<RoomAsset>;

/** qr/upload decodes the image into whatever JSON was encoded (for an asset label: id / assetTag). */
export interface QrDecodedPayload {
  id?: string;
  assetTag?: string;
  type?: string;
  [key: string]: unknown;
}

export const ROOM_ASSET_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'IN_STORE', label: 'In store' },
  { value: 'IN_USE', label: 'In use' },
  { value: 'UNDER_REPAIR', label: 'Under repair' },
  { value: 'DISPOSED', label: 'Disposed' },
];

export const ROOM_ASSET_CONDITION_OPTIONS: { value: RoomAssetCondition; label: string }[] = [
  { value: 'NEW', label: 'New' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'POOR', label: 'Poor' },
  { value: 'DAMAGED', label: 'Damaged' },
];

export function isAssetDisposed(a: Pick<RoomAsset, 'status'>): boolean {
  return (a.status || '').toUpperCase() === 'DISPOSED';
}

export function isAssetUnderRepair(a: Pick<RoomAsset, 'status'>): boolean {
  const s = (a.status || '').toUpperCase();
  return s === 'UNDER_REPAIR' || s === 'IN_REPAIR' || s === 'REPAIR';
}

/** Room and bed first, then the free-text note; "Store" only when it is not placed anywhere. */
export function assetPlacement(a: Pick<RoomAsset, 'roomId' | 'roomNumber' | 'bedNumber' | 'location'>): string {
  if (!a.roomId && !a.roomNumber) return a.location || 'Store';
  const room = `Room ${a.roomNumber || '(number not recorded)'}${a.bedNumber ? ' / Bed ' + a.bedNumber : ''}`;
  return a.location ? `${room} - ${a.location}` : room;
}
