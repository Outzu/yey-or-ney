import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideFlame } from '@lucide/angular';
import type { EventSearchData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { searchTexts } from '../core/search-texts';
import { Session } from '../core/session';
import { EventCard } from '../ui/event-card';
import { EventFilters } from '../ui/event-filters';
import { EventTile } from '../ui/event-tile';
import { EventMap } from '../ui/event-map';
import { SearchBox } from '../ui/search-box';
import { SignInPanel } from '../ui/sign-in-panel';
import { TastePrompt } from '../ui/taste-prompt';
import { ViewTabs } from '../ui/view-tabs';

@Component({
  selector: 'app-events-page',
  imports: [EventCard, EventTile, LucideFlame, EventFilters, EventMap, RouterLink, SearchBox, SignInPanel, TastePrompt, ViewTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ i18n.t().search.title }}</h1>
    <app-search-box [query]="q() ?? ''" />
    <app-event-filters [filter]="filter()" [past]="trecute() === '1'" [options]="found()" />
    @if (!filtered() && !asMap() && found().trending.length) {
      <section aria-labelledby="tendinte">
        <h2 id="tendinte"><svg lucideFlame [size]="22" aria-hidden="true"></svg> {{ t().trending }}</h2>
        <p class="muted small">{{ t().trendingNote }}</p>
        <ul class="trend ticket-shadow">
          @for (event of found().trending; track event.slug) { <li><app-event-tile [event]="event" [rank]="$index + 1" /></li> }
        </ul>
      </section>
    }
    <div class="bar">
      <h2 role="status">{{ t().results(found().events.length) }}</h2>
      @if (filtered()) { <a routerLink="/evenimente" [queryParams]="{ vedere: vedere() }">{{ t().clear }}</a> }
      <app-view-tabs [asMap]="asMap()" />
    </div>
    @if (!session.current().user) { <app-sign-in-panel>{{ t().signIn }}</app-sign-in-panel> }
    @else if (!session.scored()) { <app-taste-prompt /> }
    @if (asMap()) {
      <app-event-map [events]="found().events" />
      <p class="muted small">{{ t().mapNote }}</p>
    } @else {
      <ul class="ticket-shadow">
        @for (event of found().events; track event.slug) { <li><app-event-card [event]="event" /></li> }
      </ul>
    }
  `,
  styles: `
    :host, ul { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    section h2 { display: flex; align-items: center; gap: var(--space-2); }
    section h2 svg { color: var(--color-maybe, var(--color-go)); }
    .trend { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: var(--space-3); }
    @media (max-width: 1000px) {
      .trend { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: min(80%, 18rem); overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: var(--space-2); }
      .trend li { scroll-snap-align: start; }
    }
    .bar { display: flex; align-items: center; gap: var(--space-3); min-height: 3rem; }
    .bar a { color: var(--color-go); font-size: var(--text-sm); }
  `,
})
export class EventsPage {
  readonly found = input.required<EventSearchData>();
  // Filtrele stau în URL, deci o căutare se poate trimite prietenilor.
  readonly q = input<string>();
  readonly cand = input<string>();
  readonly dela = input<string>();
  readonly panala = input<string>();
  readonly gen = input<string>();
  readonly oras = input<string>();
  /** „1” când apar și evenimentele încheiate. */
  readonly trecute = input<string>();
  readonly vedere = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  protected readonly t = searchTexts();
  protected readonly asMap = computed(() => this.vedere() === 'harta');
  protected readonly filter = computed(() => ({
    cand: this.cand(), dela: this.dela(), panala: this.panala(), gen: this.gen(), oras: this.oras(),
  }));
  protected readonly filtered = computed(
    () => !!this.q() || !!this.trecute() || Object.values(this.filter()).some(Boolean),
  );

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().search.title} · Yey or Ney`));
  }
}
