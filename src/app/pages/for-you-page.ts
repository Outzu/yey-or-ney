import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideCalendarClock, LucideList, LucideMap } from '@lucide/angular';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { EventCard } from '../ui/event-card';
import { EventMap } from '../ui/event-map';
import { EventTile } from '../ui/event-tile';
import { SearchBox } from '../ui/search-box';

const UPCOMING = 4;

@Component({
  selector: 'app-for-you-page',
  imports: [
    EventCard, EventMap, EventTile, LucideCalendarClock, LucideList, LucideMap, RouterLink, SearchBox,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './for-you-page.css',
  template: `
    @let t = i18n.t().forYou;
    @let user = session.current().user;
    <div class="head">
      <div>
        @if (user) {
          <h1>{{ t.heading }} <span class="gradient-text">{{ t.headingMatch }}</span></h1>
        } @else {
          <h1 class="hero"><em>Yey</em> {{ t.question }} <em class="ney">Ney</em>?</h1>
          <p class="muted">{{ t.lead }}</p>
        }
        <p class="muted">{{ t.goCount(goEvents().length, user?.name ?? session.current().fan.name) }}</p>
      </div>
      <div class="tools">
        <nav class="tabs" [attr.aria-label]="t.filter">
          <a routerLink="/" [queryParams]="{ filtru: null }" queryParamsHandling="merge" [attr.aria-current]="onlyGo() ? null : 'true'">{{ t.all }} {{ events().length }}</a>
          <a routerLink="/" [queryParams]="{ filtru: 'go' }" queryParamsHandling="merge" [attr.aria-current]="onlyGo() ? 'true' : null">{{ t.onlyGo }} {{ goEvents().length }}</a>
        </nav>
        <nav class="tabs quiet" [attr.aria-label]="t.view">
          <a routerLink="/" [queryParams]="{ vedere: null }" queryParamsHandling="merge" [attr.aria-current]="asMap() ? null : 'true'">
            <svg lucideList [size]="16" aria-hidden="true"></svg> <span>{{ t.list }}</span>
          </a>
          <a routerLink="/" [queryParams]="{ vedere: 'harta' }" queryParamsHandling="merge" [attr.aria-current]="asMap() ? 'true' : null">
            <svg lucideMap [size]="16" aria-hidden="true"></svg> <span>{{ t.map }}</span>
          </a>
        </nav>
      </div>
    </div>

    <app-search-box />

    @if (user?.hasTaste === false) {
      <p class="panel prompt">{{ t.noTaste }} <a class="button primary" [routerLink]="[]" [queryParams]="{ gusturi: 1 }" queryParamsHandling="merge">{{ t.chooseArtists }}</a></p>
    }

    <!-- Cu un filtru sau cu harta deschisă, rezultatele vin imediat sub căutare. -->
    @if (!onlyGo() && !asMap()) {
      <section aria-labelledby="curand">
        <h2 id="curand"><svg lucideCalendarClock [size]="22" aria-hidden="true"></svg> {{ t.upcoming }}</h2>
        <ul class="row ticket-shadow">
          @for (event of upcoming(); track event.slug) { <li><app-event-tile [event]="event" /></li> }
        </ul>
      </section>
    }

    @if (!user) {
      <section class="panel" aria-labelledby="demo">
        <h2 id="demo">{{ t.demoTitle }}</h2>
        <p class="muted">{{ t.demoNote }}</p>
        <div class="fans">
          @for (fan of session.current().fans; track fan.id) {
            <button type="button" [attr.aria-pressed]="fan.id === session.current().fan.id" [disabled]="busy()" (click)="chooseFan(fan.id)">
              <strong>{{ fan.name }}</strong><small>{{ fan.artists.join(', ') }}</small>
            </button>
          }
        </div>
        @if (failed()) { <p role="alert">{{ i18n.t().nav.failed }}</p> }
      </section>
    }

    @if (visible().length === 0) {
      <p class="empty">
        {{ t.empty }}
        <a routerLink="/" [queryParams]="{ filtru: null }" queryParamsHandling="merge">{{ t.showAll }}</a>
      </p>
    } @else if (asMap()) {
      <app-event-map [events]="visible()" />
      <p class="muted small">{{ t.mapNote }}</p>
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
  protected readonly session = inject(Session);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly onlyGo = computed(() => this.filtru() === 'go');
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

  protected async chooseFan(fan: string) {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await this.session.update({ fan });
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
