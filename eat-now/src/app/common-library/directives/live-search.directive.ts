import { Directive, EventEmitter, HostListener, OnDestroy, Output } from '@angular/core';

/** Runs a screen's search shortly after typing stops, so no Enter is needed (also when the box is cleared). */
@Directive({ selector: 'input[appLiveSearch]', standalone: true })
export class LiveSearchDirective implements OnDestroy {
  @Output() readonly appLiveSearch = new EventEmitter<void>();
  private timer?: ReturnType<typeof setTimeout>;

  @HostListener('input')
  onInput(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.appLiveSearch.emit(), 300);
  }

  /** Enter already searches through the template, so the pending run is dropped. */
  @HostListener('keydown.enter')
  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
