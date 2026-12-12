import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendar, LucideMapPin } from '@lucide/angular';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { Poster } from './poster';

/** Biletul mic, pe verticală, din rândurile de pe prima pagină. */
@Component({
  selector: 'app-event-tile',
  imports: [LucideCalendar, LucideMapPin, Poster, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let e = event();
    <a class="ticket" [routerLink]="['/evenimente', e.slug]">
      <app-poster [event]="e" />
      @if (rank(); as place) { <span class="rank">#{{ place }}</span> }
      @else if (session.scored()) { <span class="rank">{{ e.score }}%</span> }
      <div>
        <h3>{{ e.title }}</h3>
        <p><svg lucideCalendar [size]="15" aria-hidden="true"></svg> {{ i18n.shortDates(e.startDate, e.endDate) }}</p>
        <p><svg lucideMapPin [size]="15" aria-hidden="true"></svg> {{ e.city }}</p>
      </div>
    </a>
  `,
  styles: `
    :host { display: block; height: 100%; }
    a { position: relative; display: grid; grid-template-rows: auto 1fr; height: 100%; text-decoration: none; transition: border-color var(--ease), translate var(--ease); }
    a:hover { translate: 0 -2px; border-color: var(--color-line-strong); }
    a:focus-visible { outline-offset: -6px; }
    app-poster { aspect-ratio: 4 / 3; }
    .rank { position: absolute; top: 10px; left: 10px; padding: 3px 8px; background: var(--color-overlay); border-radius: var(--radius-pill); font: 700 0.8rem/1.4 var(--font-display); }
    div { display: grid; align-content: start; gap: 5px; padding: 14px 16px 20px; border-top: 2px dashed var(--color-perforation); }
    h3 { margin-block: 4px 2px; font-size: 1.03rem; line-height: 1.25; }
    p { display: flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--color-text-soft); }
    svg { color: var(--color-text-muted); }
  `,
})
export class EventTile {
  readonly event = input.required<EventCardData>();
  /** Locul în „În tendințe”; ține locul procentului. */
  readonly rank = input<number>();
  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
}
