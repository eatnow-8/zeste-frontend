import { Pipe, PipeTransform } from '@angular/core';
import { parseIsoDate } from './date-input';

/**
 * 'yyyy-MM-dd' string -> Date for binding into a mat-datepicker (`[ngModel]="from | isoDate"`).
 * Pure, so the same Date instance is reused until the string changes.
 */
@Pipe({ name: 'isoDate', standalone: true })
export class IsoDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined): Date | null {
    return parseIsoDate(value);
  }
}
