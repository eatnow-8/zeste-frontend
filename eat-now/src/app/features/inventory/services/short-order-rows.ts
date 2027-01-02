/** Partial / leftover records keep their quantities per line (items[]); the lists show one row per line. */
export interface ShortOrderRow {
  id: string;
  purchaseOrderId?: string;
  itemId?: string;
  itemName?: string;
  warehouseName?: string;
  orderedQty?: number;
  receivedQty?: number;
  leftoverQty?: number;
  status?: string;
  updatedAt?: string;
}

export function toShortOrderRows(records: any[]): ShortOrderRow[] {
  return records.reduce<ShortOrderRow[]>((rows, record) => {
    const lines: any[] = record.items?.length ? record.items : [{}];
    return rows.concat(lines.map((line, i) => ({
      id: `${record.id}:${i}`,
      purchaseOrderId: record.originalPoNumber || record.originalPoId,
      itemId: line.itemId,
      itemName: line.itemName,
      warehouseName: record.warehouseName,
      orderedQty: line.orderedQty,
      receivedQty: line.receivedQty,
      leftoverQty: line.pendingQty,
      status: record.status,
      updatedAt: record.updatedAt || record.createdAt
    })));
  }, []);
}
