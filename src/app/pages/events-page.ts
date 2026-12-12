import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { EventCard } from '../ui/event-card';
import { SearchBox } from '../ui/search-box';

@Component({
  selector: 'app-events-page',
  imports: [EventCard, RouterLink, SearchBox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().search;
    <h1>{{ t.title }}</h1>
    <app-search-box [query]="q() ?? ''" />
    <p class="muted" role="status">{{ q() ? t.results(events().length, q()!) : t.byDate }}</p>
    <a class="button" routerLink="/evenimente" [queryParams]="{ trecute: trecute() ? null : 1 }" queryParamsHandling="merge">{{ trecute() ? t.hidePast : t.showPast }}</a>
    <ul class="ticket-shadow">
      @for (event of events(); track event.slug) { <li><app-event-card [event]="event" /></li> }
    </ul>
  `,
  styles: `
    .button { justify-self: start; }
    :host, ul { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
  `,
})
export class EventsPage {
  readonly events = input.required<EventCardData[]>();
  readonly q = input<string>();
  /** „1” când apar și evenimentele încheiate. */
  readonly trecute = input<string>();
  protected readonly i18n = inject(I18n);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().search.title} · Yey or Ney`));
  }
}
