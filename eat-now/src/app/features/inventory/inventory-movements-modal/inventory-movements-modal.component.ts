// inventory-movements-modal.component.ts
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryItem, Movement, InventoryService } from '../../../shared/services/inventory.service';
import { ValidationPatternsService } from '../../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../../common-library/services/error-messages.service';
import { ApiService } from '../../../common-library/services/api.service';

@Component({
  selector: 'app-inventory-movements-modal',
  templateUrl: './inventory-movements-modal.component.html',
  styleUrls: ['./inventory-movements-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryMovementsModalComponent implements OnInit {

  movement: Partial<Movement> = {
    itemId: '',
    type: 'IN',
    quantity: 1,
    date: new Date(),
    reason: '',
    reference: '',
    performedBy: '',
    notes: ''
  };

  items: InventoryItem[] = [];
  selectedItem: InventoryItem | null = null;

  movementReasons = {
    IN: [
      'Purchased from supplier',
      'Returned by user',
      'Stock adjustment (found extra)',
      'Received as donation',
      'Transferred from another location',
      'Other'
    ],
    OUT: [
      'Used in hostel',
      'Given to resident',
      'Damaged/Expired',
      'Stolen/Lost',
      'Stock adjustment (count correction)',
      'Transferred to another location',
      'Other'
    ]
  };

  get reasonsIN(): string[] { return this.movementReasons.IN; }
  get reasonsOUT(): string[] { return this.movementReasons.OUT; }

  constructor(
    public dialogRef: MatDialogRef<InventoryMovementsModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { itemId?: string },
    private inventoryService: InventoryService,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    if (data?.itemId) {
      this.movement.itemId = data.itemId;
    }
  }

  ngOnInit(): void {
    this.inventoryService.items$.subscribe(items => {
      this.items = items.filter(i => i.isActive);
      this.updateSelectedItem();
      this.cdr.markForCheck();
    });

    this.movement.reference = this.generateReference();
  }

  generateReference(): string {
    const prefix = this.movement.type === 'IN' ? 'IN' : 'OUT';
    const timestamp = new Date().getTime().toString().slice(-6);
    return `${prefix}${timestamp}`;
  }

  onTypeChange(): void {
    this.movement.reason = '';
    this.movement.reference = this.generateReference();
  }

  onItemChange(): void {
    this.updateSelectedItem();
  }

  updateSelectedItem(): void {
    this.selectedItem = this.items.find(i => i.id === this.movement.itemId) || null;
  }

  getNewStock(): number {
    if (!this.selectedItem) return 0;
    const qty = this.movement.quantity || 0;
    return this.movement.type === 'IN'
      ? this.selectedItem.currentStock + qty
      : Math.max(0, this.selectedItem.currentStock - qty);
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (!this.movement.itemId || !this.movement.quantity || !this.movement.reason) {
      this.apiService.openSnackBar('Please fill in all required fields: Item, Quantity, and Reason', 'WARN');
      return;
    }

    if (this.movement.type === 'OUT' && this.selectedItem) {
      if ((this.movement.quantity || 0) > this.selectedItem.currentStock) {
        this.apiService.openSnackBar(
          `Not enough stock! Current stock is ${this.selectedItem.currentStock} ${this.selectedItem.unitName}`,
          'WARN'
        );
        return;
      }
    }

    this.movement.itemName = this.selectedItem?.name;
    this.movement.date = new Date();

    this.inventoryService.addMovement(this.movement as Omit<Movement, 'id'>);
    this.dialogRef.close(this.movement);
  }
}
