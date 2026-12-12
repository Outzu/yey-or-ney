import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { NotificationData } from '@/domain/api';
import { feedTexts } from '../core/feed-texts';
import { Session } from '../core/session';
import { NotificationList } from './notification-list';

/** Conținutul clopoțelului: se încarcă la fiecare deschidere, apoi marchează notificările drept citite. */
@Component({
  selector: 'app-notification-panel',
  imports: [NotificationList, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().notifications;
    <p class="head"><strong>{{ t.title }}</strong> <a routerLink="/notificari">{{ t.all }}</a></p>
    @if (failed()) { <p class="muted failed" role="alert">{{ t.failed }}</p> }
    @if (notifications(); as list) { <app-notification-list [compact]="true" [notifications]="list" /> }
  `,
  styles: `
    .head { display: flex; justify-content: space-between; gap: var(--space-3); margin-bottom: 4px; padding: 10px 12px; border-bottom: 1px solid var(--color-line); font-size: var(--text-sm); }
    .failed { padding: 9px 12px; }
  `,
})
export class NotificationPanel {
  protected readonly texts = feedTexts();
  protected readonly notifications = signal<NotificationData[] | null>(null);
  protected readonly failed = signal(false);
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  constructor() {
    void this.load();
  }

  private async load() {
    try {
      const list = (await firstValueFrom(this.http.get<NotificationData[] | null>('/api/notifications'))) ?? [];
      this.notifications.set(list);
      if (!list.some((n) => !n.read)) return;
      await firstValueFrom(this.http.post('/api/notifications/read', {}));
      await this.session.load();
    } catch {
      this.failed.set(!this.notifications());
    }
  }
}
