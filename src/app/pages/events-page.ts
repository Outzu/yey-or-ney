import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { EventSearchData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { searchTexts } from '../core/search-texts';
import { Session } from '../core/session';
import { EventCard } from '../ui/event-card';
import { EventFilters } from '../ui/event-filters';
import { EventMap } from '../ui/event-map';
import { SearchBox } from '../ui/search-box';
import { SignInPanel } from '../ui/sign-in-panel';
import { TastePrompt } from '../ui/taste-prompt';
import { ViewTabs } from '../ui/view-tabs';

@Component({
  selector: 'app-events-page',
  imports: [EventCard, EventFilters, EventMap, RouterLink, SearchBox, SignInPanel, TastePrompt, ViewTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ i18n.t().search.title }}</h1>
    <app-search-box [query]="q() ?? ''" />
    <app-event-filters [filter]="filter()" [past]="trecute() === '1'" [options]="found()" />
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
