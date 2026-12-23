import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

/**
 * Lets a list screen open already searched (`?q=`), as global search does.
 * The first value only sets the fields, because the screen's own first load follows;
 * `reload` runs when the parameter changes while the screen is already open.
 */
export function onSearchParam(
  route: ActivatedRoute,
  destroyRef: DestroyRef,
  apply: (query: string) => void,
  reload: () => void = () => undefined,
): void {
  let first = true;
  route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe(params => {
    const query = params.get('q')?.slice(0, 100);
    if (query) {
      apply(query);
      if (!first) reload();
    }
    first = false;
  });
}
