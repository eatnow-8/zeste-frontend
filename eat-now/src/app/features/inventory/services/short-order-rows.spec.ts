import { toShortOrderRows } from './short-order-rows';

describe('toShortOrderRows', () => {
  it('makes one row per order line with the order number and quantities', () => {
    const rows = toShortOrderRows([{
      id: 'p1', originalPoNumber: 'PO-1', warehouseName: 'Main', createdAt: '2027-01-01',
      items: [{ itemName: 'Rice', orderedQty: 10, receivedQty: 6, pendingQty: 4 }, { itemName: 'Oil', orderedQty: 2 }]
    }]);
    expect(rows.length).toBe(2);
    expect(rows[0]).toEqual(jasmine.objectContaining(
      { purchaseOrderId: 'PO-1', itemName: 'Rice', orderedQty: 10, receivedQty: 6, leftoverQty: 4 }));
  });
});
