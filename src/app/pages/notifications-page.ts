import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import type { NotificationData } from '@/domain/api';
import { feedTexts } from '../core/feed-texts';
import { Session } from '../core/session';
import { NotificationList } from '../ui/notification-list';

@Component({
  selector: 'app-notifications-page',
  imports: [NotificationList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="gradient-text">{{ texts().notifications.title }}</h1>
    <app-notification-list [notifications]="notifications()" />
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 40rem); justify-content: center; gap: var(--space-4); }
    h1 { width: fit-content; }
  `,
})
export class NotificationsPage {
  readonly notifications = input.required<NotificationData[]>();
  protected readonly texts = feedTexts();

  constructor() {
    const title = inject(Title);
    const http = inject(HttpClient);
    const session = inject(Session);
    effect(() => title.setTitle(`${this.texts().notifications.title} · Yey or Ney`));
    // Le arătăm o dată drept necitite, apoi le marcăm citite și actualizăm clopoțelul.
    effect(() => {
      if (this.notifications().some((n) => !n.read) && typeof window !== 'undefined') {
        void firstValueFrom(http.post('/api/notifications/read', {})).then(() => session.load());
      }
    });
  }
}
