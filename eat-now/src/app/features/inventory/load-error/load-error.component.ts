import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

/** A list that failed to load must say so instead of looking empty. */
@Component({
  selector: 'app-load-error',
  template: `
    <div class="no-records-container text-center py-5" role="alert">
      <div class="no-records-icon-shell"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i></div>
      <p class="no-records-title">{{ message }}</p>
      <button type="button" class="btn btn-secondary btn-sm px-4" (click)="retry.emit()">Try again</button>
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoadErrorComponent {
  @Input() message = 'Could not load this list.';
  @Output() retry = new EventEmitter<void>();
}
