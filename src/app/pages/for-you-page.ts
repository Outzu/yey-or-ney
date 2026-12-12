import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideList, LucideMap } from '@lucide/angular';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { EventCard } from '../ui/event-card';
import { EventMap } from '../ui/event-map';

@Component({
  selector: 'app-for-you-page',
  imports: [EventCard, EventMap, LucideList, LucideMap, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './for-you-page.css',
  template: `
    @let t = i18n.t().forYou;
    <h1>{{ t.title }}</h1>
    <p class="lead">{{ t.goCount(goEvents().length, session.current().user?.name ?? session.current().fan.name) }}</p>

    @if (session.current().user?.hasTaste === false) {
      <p class="prompt">{{ t.noTaste }} <a routerLink="/gusturi">{{ t.chooseArtists }}</a></p>
    }

    <div class="toolbar">
      <nav [attr.aria-label]="t.filter">
        <a routerLink="/" [queryParams]="{ filtru: null }" queryParamsHandling="merge" [attr.aria-current]="onlyGo() ? null : 'true'">{{ t.all }}</a>
        <a routerLink="/" [queryParams]="{ filtru: 'go' }" queryParamsHandling="merge" [attr.aria-current]="onlyGo() ? 'true' : null">{{ t.onlyGo }}</a>
      </nav>
      <nav [attr.aria-label]="t.view">
        <a routerLink="/" [queryParams]="{ vedere: null }" queryParamsHandling="merge" [attr.aria-current]="asMap() ? null : 'true'">
          <svg lucideList [size]="18" aria-hidden="true"></svg> {{ t.list }}
        </a>
        <a routerLink="/" [queryParams]="{ vedere: 'harta' }" queryParamsHandling="merge" [attr.aria-current]="asMap() ? 'true' : null">
          <svg lucideMap [size]="18" aria-hidden="true"></svg> {{ t.map }}
        </a>
      </nav>
    </div>

    @if (visible().length === 0) {
      <p class="empty">
        {{ t.empty }}
        <a routerLink="/" [queryParams]="{ filtru: null }" queryParamsHandling="merge">{{ t.showAll }}</a>
      </p>
    } @else if (asMap()) {
      <app-event-map [events]="visible()" />
      <p class="note">{{ t.mapNote }}</p>
    } @else {
      <ul class="grid">
        @for (event of visible(); track event.slug) {
          <li><app-event-card [event]="event" /></li>
        }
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
  protected readonly onlyGo = computed(() => this.filtru() === 'go');
  protected readonly asMap = computed(() => this.vedere() === 'harta');
  protected readonly goEvents = computed(() => this.events().filter((e) => e.verdict === 'go'));
  protected readonly visible = computed(() => (this.onlyGo() ? this.goEvents() : this.events()));

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().forYou.title} · Yey or Ney`));
  }
}
