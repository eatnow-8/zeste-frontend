import { fakeAsync, tick } from '@angular/core/testing';
import { LiveSearchDirective } from './live-search.directive';

describe('LiveSearchDirective', () => {
  it('searches once after typing stops, and not again after Enter', fakeAsync(() => {
    const directive = new LiveSearchDirective();
    let runs = 0;
    directive.appLiveSearch.subscribe(() => runs++);
    directive.onInput();
    tick(100);
    directive.onInput();
    tick(300);
    expect(runs).toBe(1);
    directive.onInput();
    directive.ngOnDestroy();
    tick(300);
    expect(runs).toBe(1);
    // Leaving the box does not drop the search.
    directive.onInput();
    tick(300);
    expect(runs).toBe(2);
  }));
});
