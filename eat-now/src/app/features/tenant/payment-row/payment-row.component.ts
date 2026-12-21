import { HumanizePipe } from '../../../shared/pipes/humanize.pipe';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { PaymentItem } from '../../finance/finance.model';

/** Statuses a resident cares about: started-but-abandoned orders are noise. */
export const HISTORY_STATUSES: PaymentItem['status'][] = ['SUCCESS', 'REFUNDED', 'PENDING', 'FAILED'];

/** One payment in a resident's history: icon, what / when / receipt no., amount and status. */
@Component({
  selector: 'app-payment-row',
  standalone: true,
  imports: [HumanizePipe, CommonModule, InrPipe],
  templateUrl: './payment-row.component.html',
  styleUrls: ['./payment-row.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentRowComponent {
  @Input({ required: true }) payment!: PaymentItem;
  @Input() downloading = false;
  @Output() download = new EventEmitter<PaymentItem>();

  get title(): string {
    const what = this.payment.purpose === 'DEPOSIT' ? 'Security deposit' : 'Rent';
    return this.payment.type === 'REFUND' ? `${what} refund` : what;
  }

  get tone(): 'ok' | 'bad' | 'wait' {
    const s = this.payment.status;
    return s === 'SUCCESS' || s === 'REFUNDED' ? 'ok' : s === 'FAILED' ? 'bad' : 'wait';
  }

  get icon(): string {
    if (this.payment.type === 'REFUND') return 'bi-arrow-return-left';
    return this.tone === 'ok' ? 'bi-check2' : this.tone === 'bad' ? 'bi-x-lg' : 'bi-hourglass-split';
  }

  /** The PDF exists once the payment is confirmed and has a receipt number. */
  get canDownload(): boolean {
    return (this.payment.status === 'SUCCESS' || this.payment.status === 'REFUNDED') && !!this.payment.receiptNumber;
  }
}
