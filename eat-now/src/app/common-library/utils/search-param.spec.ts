import { DestroyRef } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { onSearchParam } from './search-param';

describe('onSearchParam', () => {
  it('only fills the field on open, and reloads when the query changes later', () => {
    const params = new BehaviorSubject(convertToParamMap({ q: 'asha' }));
    const applied: string[] = [];
    let reloads = 0;

    onSearchParam(
      { queryParamMap: params } as unknown as ActivatedRoute,
      { onDestroy: () => () => undefined } as unknown as DestroyRef,
      q => applied.push(q),
      () => reloads++,
    );
    expect([applied, reloads]).toEqual([['asha'], 0]);

    params.next(convertToParamMap({ q: 'ravi' }));
    expect([applied, reloads]).toEqual([['asha', 'ravi'], 1]);
  });
});
