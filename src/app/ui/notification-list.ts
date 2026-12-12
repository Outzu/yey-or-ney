import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCoins, LucideHeart, LucideMapPinCheck, LucideMessageCircle } from '@lucide/angular';
import type { NotificationData } from '@/domain/api';
import { ago, feedTexts } from '../core/feed-texts';
import { I18n } from '../core/i18n';

/** Notificările, pe pagina lor și în panoul clopoțelului. */
@Component({
  selector: 'app-notification-list',
  imports: [LucideCoins, LucideHeart, LucideMapPinCheck, LucideMessageCircle, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': 'compact()' },
  template: `
    @let t = texts().notifications;
    @let locale = i18n.locale();
    <ul>
      @for (n of notifications(); track n.id) {
        <li class="panel" [class.unread]="!n.read">
          <span class="icon" [class]="n.kind" aria-hidden="true">
            @switch (n.kind) {
              @case ('like') { <svg lucideHeart [size]="18"></svg> }
              @case ('comment') { <svg lucideMessageCircle [size]="18"></svg> }
              @case ('points') { <svg lucideCoins [size]="18"></svg> }
              @case ('arrived') { <svg lucideMapPinCheck [size]="18"></svg> }
            }
          </span>
          <div>
            <p>
              @switch (n.kind) {
                @case ('like') { {{ t.like(n.actor) }} }
                @case ('comment') { {{ t.comment(n.actor) }} }
                @case ('points') { {{ t.points(n.points ?? 0, t.reasons[n.reason ?? ''] ?? '') }} }
                @case ('arrived') { {{ t.arrived(n.actor, n.event ?? '') }} }
              }
            </p>
            <p class="muted small">
              <time [attr.datetime]="n.createdAt">{{ ago(n.createdAt, locale) }}</time>
              @if (n.kind === 'points') { · <a routerLink="/puncte">{{ t.points_link }}</a> }
              @else if (n.kind === 'arrived') { · <a [routerLink]="['/evenimente', n.slug, 'live']">{{ t.openLive }}</a> }
              @else { · <a routerLink="/feed" [queryParams]="n.slug ? { eveniment: n.slug } : {}">{{ t.open }}</a> }
            </p>
          </div>
        </li>
      } @empty {
        <li class="muted">{{ t.empty }}</li>
      }
    </ul>
  `,
  styles: `
    ul { display: grid; gap: var(--space-3); }
    li.panel { display: flex; align-items: flex-start; gap: var(--space-3); padding-block: var(--space-4); }
    li.unread { border-color: color-mix(in srgb, var(--color-go) 50%, transparent); }
    .icon { display: grid; place-items: center; flex: none; width: 2.25rem; height: 2.25rem; border-radius: 50%; background: var(--color-surface-raised); }
    .icon.like { color: var(--color-no); }
    .icon.comment { color: var(--color-go); }
    .icon.points { color: var(--color-maybe); }
    .icon.arrived { color: var(--color-go); }
    :host(.compact) ul { gap: 2px; }
    :host(.compact) li { padding: 9px 10px; border: 0; border-radius: 14px; background: none; box-shadow: none; font-size: var(--text-sm); }
    :host(.compact) li.unread { background: color-mix(in srgb, var(--color-no) 10%, transparent); }
  `,
})
export class NotificationList {
  readonly notifications = input.required<NotificationData[]>();
  readonly compact = input(false);
  protected readonly i18n = inject(I18n);
  protected readonly texts = feedTexts();
  protected readonly ago = ago;
}
