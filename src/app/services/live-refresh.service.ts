import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import {
  EMPTY, Observable, catchError, defer, distinctUntilChanged, exhaustMap, filter,
  fromEvent, map, merge, of, startWith, switchMap, timeout, timer
} from 'rxjs';
import { ApiError } from './api-error';

type RefreshResult<T> = { data: T; error: null } | { data: null; error: string };

@Injectable({ providedIn: 'root' })
export class LiveRefreshService {
  private readonly document = inject(DOCUMENT);

  watch<T>(load: () => Observable<T>, refresh: Observable<void> = EMPTY): Observable<RefreshResult<T>> {
    const automatic = merge(timer(5000, 5000), fromEvent(this.document, 'visibilitychange'))
      .pipe(filter(() => !this.document.hidden));

    // Los cambios de selección y las escrituras locales descartan lecturas anteriores.
    // Una revisión periódica espera a que termine la lectura que está en curso.
    return refresh.pipe(
      startWith(undefined),
      switchMap(() => merge(of(undefined), automatic).pipe(
        exhaustMap(() => defer(load).pipe(
          timeout({ first: 15000 }),
          map(data => ({ data, error: null })),
          catchError(error => of({ data: null, error: ApiError.from(error).message }))
        )),
        distinctUntilChanged((previous, current) => previous === current, result => JSON.stringify(result))
      ))
    );
  }
}
