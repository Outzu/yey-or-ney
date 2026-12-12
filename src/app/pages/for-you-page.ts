import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideCalendarClock } from '@lucide/angular';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { searchTexts } from '../core/search-texts';
import { Session } from '../core/session';
import { EventCard } from '../ui/event-card';
import { EventMap } from '../ui/event-map';
import { EventTile } from '../ui/event-tile';
import { SearchBox } from '../ui/search-box';
import { TastePrompt } from '../ui/taste-prompt';
import { ViewTabs } from '../ui/view-tabs';

const UPCOMING = 4;

@Component({
  selector: 'app-for-you-page',
  imports: [
    EventCard, EventMap, EventTile, LucideCalendarClock, RouterLink, SearchBox, TastePrompt, ViewTabs,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './for-you-page.css',
  template: `
    @let t = i18n.t().forYou;
    @let user = session.current().user;
    <div class="head">
      <h1>{{ t.heading }} @if (session.scored()) { <span class="gradient-text">{{ t.headingMatch }}</span> }</h1>
      @if (session.scored()) { <p class="muted">{{ t.goCount(goEvents().length, user?.name ?? '') }}</p> }
    </div>
    <div class="tools">
      @if (session.scored()) {
      <nav class="tabs" [attr.aria-label]="t.filter">
        <a routerLink="/" [queryParams]="{ filtru: null }" queryParamsHandling="merge" [attr.aria-current]="onlyGo() ? null : 'true'">{{ t.all }} {{ events().length }}</a>
        <a routerLink="/" [queryParams]="{ filtru: 'go' }" queryParamsHandling="merge" [attr.aria-current]="onlyGo() ? 'true' : null">{{ t.onlyGo }} {{ goEvents().length }}</a>
      </nav>
      }
      <app-view-tabs [asMap]="asMap()" />
    </div>

    <app-search-box />

    @if (user && !session.scored()) { <app-taste-prompt /> }

    <!-- Cu un filtru sau cu harta deschisă, rezultatele vin imediat sub căutare. -->
    @if (!onlyGo() && !asMap()) {
      <section aria-labelledby="curand">
        <h2 id="curand"><svg lucideCalendarClock [size]="22" aria-hidden="true"></svg> {{ t.upcoming }}</h2>
        <ul class="row ticket-shadow">
          @for (event of upcoming(); track event.slug) { <li><app-event-tile [event]="event" /></li> }
        </ul>
      </section>
    }

    @if (visible().length === 0) {
      <p class="empty">
        {{ t.empty }}
        <a routerLink="/" [queryParams]="{ filtru: null }" queryParamsHandling="merge">{{ t.showAll }}</a>
      </p>
    } @else if (asMap()) {
      <app-event-map [events]="visible()" />
      <p class="muted small">{{ search().mapNote }}</p>
    } @else {
      <h2 class="visually-hidden">{{ t.title }}</h2>
      <ul class="list ticket-shadow">
        @for (event of visible(); track event.slug) { <li><app-event-card [event]="event" /></li> }
      </ul>
    }
  `,
})
export class ForYouPage {
  readonly events = input.required<EventCardData[]>();
  /** Filtrul și vederea stau în URL, deci se pot trimite prietenilor. */
  readonly filtru = input<string>();
  readonly vedere = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly search = searchTexts();
  protected readonly session = inject(Session);
  protected readonly onlyGo = computed(() => this.session.scored() && this.filtru() === 'go');
  protected readonly asMap = computed(() => this.vedere() === 'harta');
  protected readonly goEvents = computed(() => this.events().filter((e) => e.verdict === 'go'));
  protected readonly visible = computed(() => (this.onlyGo() ? this.goEvents() : this.events()));
  protected readonly upcoming = computed(() =>
    [...this.events()].sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, UPCOMING),
  );

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().forYou.title} · Yey or Ney`));
  }
}
