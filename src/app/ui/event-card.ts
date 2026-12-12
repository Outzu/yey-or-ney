import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendar, LucideMapPin, LucideMusic2, LucideStar } from '@lucide/angular';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { Poster } from './poster';
import { ScoreOrb } from './score-orb';

/** Biletul lat din listă: afiș, detalii și cotorul cu scorul și prețul. Fără scor nu are cotor, iar prețul trece la detalii. */
@Component({
  selector: 'app-event-card',
  imports: [LucideCalendar, LucideMapPin, LucideMusic2, LucideStar, NgTemplateOutlet, Poster, RouterLink, ScoreOrb],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let e = event();
    @let t = i18n.t().event;
    <article class="ticket" [class.plain]="!session.scored()">
      <app-poster [event]="e" />
      <div class="body">
        @if (e.fictional) { <span class="badge">{{ t.fictional }}</span> }
        @if (e.ended) { <span class="badge">{{ t.ended }}</span> }
        <h3><a [routerLink]="['/evenimente', e.slug]">{{ e.title }}</a></h3>
        <p class="meta">
          <span><svg lucideCalendar [size]="16" aria-hidden="true"></svg> {{ i18n.dates(e.startDate, e.endDate) }}</span>
          <span><svg lucideMapPin [size]="16" aria-hidden="true"></svg> {{ e.venue }}, {{ e.city }}</span>
        </p>
        <ul>
          @for (artist of e.topArtists; track artist.name) {
            <li [class]="session.scored() ? artist.kind : ''">
              @switch (session.scored() && artist.kind) {
                @case ('direct') { <svg lucideStar [size]="15" aria-hidden="true"></svg> }
                @case ('close') { <svg lucideMusic2 [size]="15" aria-hidden="true"></svg> }
              }
              {{ artist.name }}
            </li>
          }
          @if (e.moreArtists > 0) { <li class="more">{{ t.moreArtists(e.moreArtists) }}</li> }
        </ul>
        @if (session.scored()) { <p class="why">{{ i18n.reason(e.reason) }}</p> } @else { <ng-container [ngTemplateOutlet]="cost" /> }
      </div>
      @if (session.scored()) {
      <div class="stub">
        <app-score-orb [score]="e.score" [verdict]="e.verdict" />
        <ng-container [ngTemplateOutlet]="cost" />
      </div>
      }
    </article>
    <ng-template #cost>
        <p class="price">
          @if (e.price; as price) { <small>{{ t.from }}</small>{{ i18n.amount(price) }}@if (price.plusFees) { <small>{{ t.plusFees }}</small> } }
          @else { <small>{{ t.noPrice }}</small> }
        </p>
    </ng-template>
  `,
  styles: `
    article { position: relative; display: grid; grid-template-columns: 250px 1fr auto; transition: border-color var(--ease), translate var(--ease); }
    article:hover { translate: 0 -2px; border-color: var(--color-line-strong); }
    app-poster { margin: 6px; min-height: 11rem; border-radius: var(--radius-md); }
    .body { display: grid; align-content: center; gap: 10px; min-width: 0; padding: 20px 24px; }
    h3 { font-size: 1.375rem; font-weight: 750; }
    h3 a { text-decoration: none; }
    /* Tot biletul e clickabil, dar cititorul de ecran vede un singur link. */
    h3 a::after { content: ""; position: absolute; inset: 0; border-radius: var(--radius-lg); }
    h3 a:focus-visible { outline: none; }
    h3 a:focus-visible::after { outline: 2px solid var(--color-go); outline-offset: -8px; }
    .meta { display: flex; flex-wrap: wrap; gap: 6px 18px; color: var(--color-text-soft); font-size: var(--text-sm); }
    .meta span { display: inline-flex; align-items: center; gap: 7px; }
    .meta svg { color: var(--color-text-muted); }
    ul { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    li {
      display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; font-size: var(--text-sm); font-weight: 500;
      background: var(--color-surface-raised); border: 1px solid var(--color-line); border-radius: var(--radius-pill);
    }
    .direct { background: color-mix(in srgb, var(--color-go) 10%, transparent); border-color: color-mix(in srgb, var(--color-go) 35%, transparent); color: var(--color-go); }
    .close { background: color-mix(in srgb, var(--color-no) 14%, transparent); border-color: color-mix(in srgb, var(--color-no) 35%, transparent); color: var(--color-no); }
    .more { background: none; border-color: var(--color-line-strong); color: var(--color-text-soft); }
    .why { font-size: var(--text-sm); color: var(--color-text-soft); }
    .stub { display: grid; align-content: center; justify-items: center; gap: 14px; min-width: 9.5rem; padding: 20px 24px 20px 28px; border-left: 2px dashed var(--color-perforation); }
    .price { display: grid; text-align: center; font-size: 1.5rem; font-weight: 800; letter-spacing: -0.03em; line-height: 1.2; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .price small { font-size: var(--text-xs); font-weight: 500; letter-spacing: 0; color: var(--color-text-muted); }
    .plain { grid-template-columns: 250px 1fr; }
    .plain .price { display: flex; align-items: baseline; gap: 6px; text-align: left; font-size: 1.25rem; }
    @media (max-width: 1000px) {
      article, .plain { grid-template-columns: 180px 1fr; }
      .stub { grid-column: 1 / -1; display: flex; justify-content: space-between; margin-inline: 20px; padding: 14px 0 20px; border-left: 0; border-top: 2px dashed var(--color-perforation); }
      .price { text-align: right; font-size: 1.375rem; }
    }
    @media (max-width: 720px) {
      article, .plain { grid-template-columns: minmax(0, 1fr); }
      app-poster { aspect-ratio: 16 / 9; min-height: 0; }
      .body { padding: 14px 18px 16px; }
      h3 { font-size: 1.2rem; }
    }
  `,
})
export class EventCard {
  readonly event = input.required<EventCardData>();
  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
}
