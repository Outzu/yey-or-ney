import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendarDays, LucideMapPin, LucideMusic } from '@lucide/angular';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Poster } from './poster';
import { ScoreRing } from './score-ring';
import { VerdictBadge } from './verdict-badge';

@Component({
  selector: 'app-event-card',
  imports: [LucideCalendarDays, LucideMapPin, LucideMusic, Poster, RouterLink, ScoreRing, VerdictBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let e = event();
    @let t = i18n.t().event;
    <article [attr.data-verdict]="e.verdict">
      <app-poster [slug]="e.slug" [title]="e.title" [city]="e.city" />
      <div class="body">
        <div class="badges">
          <app-verdict-badge [verdict]="e.verdict" />
          @if (e.fictional) { <span class="demo">{{ t.fictional }}</span> }
        </div>
        <h2><a [routerLink]="['/evenimente', e.slug]">{{ e.title }}</a></h2>
        <p class="reason">{{ i18n.reason(e.reason) }}</p>
        <ul>
          <li><svg lucideCalendarDays [size]="18" aria-hidden="true"></svg> {{ i18n.dates(e.startDate, e.endDate) }}</li>
          <li><svg lucideMapPin [size]="18" aria-hidden="true"></svg> {{ e.venue }}, {{ e.city }}</li>
          <li>
            <svg lucideMusic [size]="18" aria-hidden="true"></svg>
            <span>{{ e.topArtists.join(', ') }}@if (e.moreArtists > 0) {&ngsp;{{ t.moreArtists(e.moreArtists) }}}</span>
          </li>
        </ul>
        <div class="footer">
          <app-score-ring [score]="e.score" [verdict]="e.verdict" />
          <span class="price">{{ i18n.price(e.price) }}</span>
        </div>
      </div>
    </article>
  `,
  styles: `
    :host { display: block; height: 100%; }
    article {
      position: relative; display: flex; flex-direction: column; height: 100%;
      padding: var(--space-3); background: var(--color-surface);
      border: 1px solid var(--color-line); border-radius: var(--radius-md);
      transition: border-color var(--ease);
    }
    article:hover, article:focus-within { border-color: var(--verdict); }
    .body { display: flex; flex-direction: column; flex: 1; gap: var(--space-3); padding: var(--space-4) var(--space-2) var(--space-2); }
    .badges { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
    .demo { padding: var(--space-1) var(--space-3); border: 1px solid var(--color-line); border-radius: var(--radius-pill); font-size: var(--text-sm); color: var(--color-text-muted); }
    h2 { font-size: var(--text-lg); }
    h2 a { text-decoration: none; }
    /* Tot cardul e clickabil, dar cititorul de ecran vede un singur link. */
    h2 a::after { content: ""; position: absolute; inset: 0; border-radius: var(--radius-md); }
    .reason { font-weight: 600; color: var(--verdict); }
    ul { display: grid; gap: var(--space-2); font-size: var(--text-sm); color: var(--color-text-muted); }
    li { display: flex; gap: var(--space-2); }
    .footer { display: flex; align-items: center; gap: var(--space-4); margin-top: auto; padding-top: var(--space-3); }
    .price { font-weight: 600; }
  `,
})
export class EventCard {
  readonly event = input.required<EventCardData>();
  protected readonly i18n = inject(I18n);
}
