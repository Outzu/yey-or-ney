import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideCoins, LucideHeart, LucideMessageCircle } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { NotificationData } from '@/domain/api';
import { ago, feedTexts } from '../core/feed-texts';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';

@Component({
  selector: 'app-notifications-page',
  imports: [LucideCoins, LucideHeart, LucideMessageCircle, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().notifications;
    @let locale = i18n.locale();
    <h1 class="gradient-text">{{ t.title }}</h1>
    <ul>
      @for (n of notifications(); track n.id) {
        <li class="panel" [class.unread]="!n.read">
          <span class="icon" [class]="n.kind" aria-hidden="true">
            @switch (n.kind) {
              @case ('like') { <svg lucideHeart [size]="18"></svg> }
              @case ('comment') { <svg lucideMessageCircle [size]="18"></svg> }
              @case ('points') { <svg lucideCoins [size]="18"></svg> }
            }
          </span>
          <div>
            <p>
              @switch (n.kind) {
                @case ('like') { {{ t.like(n.actor) }} }
                @case ('comment') { {{ t.comment(n.actor) }} }
                @case ('points') { {{ t.points(n.points ?? 0, t.reasons[n.reason ?? ''] ?? '') }} }
              }
            </p>
            <p class="muted small">
              <time [attr.datetime]="n.createdAt">{{ ago(n.createdAt, locale) }}</time>
              @if (n.kind === 'points') { · <a routerLink="/puncte">{{ t.points_link }}</a> }
              @else if (n.slug) { · <a routerLink="/feed" [queryParams]="{ eveniment: n.slug }">{{ t.open }}</a> }
            </p>
          </div>
        </li>
      } @empty {
        <li class="muted">{{ t.empty }}</li>
      }
    </ul>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 40rem); justify-content: center; gap: var(--space-4); }
    h1 { width: fit-content; }
    ul { display: grid; gap: var(--space-3); }
    li.panel { display: flex; align-items: flex-start; gap: var(--space-3); padding-block: var(--space-4); }
    li.unread { border-color: color-mix(in srgb, var(--color-go) 50%, transparent); }
    .icon { display: grid; place-items: center; flex: none; width: 2.25rem; height: 2.25rem; border-radius: 50%; background: var(--color-surface-raised); }
    .icon.like { color: var(--color-no); }
    .icon.comment { color: var(--color-go); }
    .icon.points { color: var(--color-maybe); }
  `,
})
export class NotificationsPage {
  readonly notifications = input.required<NotificationData[]>();
  protected readonly i18n = inject(I18n);
  protected readonly texts = feedTexts();
  protected readonly ago = ago;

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
