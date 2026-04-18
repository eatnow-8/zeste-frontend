import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { EMPTY } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { NotificationService } from '../../shared/services/notification.service';
import * as NotificationActions from './notification.actions';
import { Notification } from './notification.actions';

@Injectable()
export class NotificationEffects {

  /** Bridge: every message emitted by the WebSocket service → NgRx store */
  incomingWebSocketNotification$ = createEffect(() =>
    this.actions$.pipe(
      // Kick off the bridge once the root effects are initialized
      ofType('@ngrx/effects/init'),
      switchMap(() =>
        this.notificationService.notifications$.pipe(
          map(incoming => {
            const notification: Notification = {
              id:        (incoming as any).id        ?? `ws-${Date.now()}`,
              title:     (incoming as any).title     ?? 'New Notification',
              message:   (incoming as any).message   ?? '',
              type:      (incoming as any).type      ?? 'info',
              timestamp: (incoming as any).createdAt ?? new Date(),
              read:      (incoming as any).isRead    ?? false,
            };
            return NotificationActions.addNotification({ notification });
          })
        )
      )
    )
  );

  constructor(
    private actions$: Actions,
    private notificationService: NotificationService
  ) {}
}
