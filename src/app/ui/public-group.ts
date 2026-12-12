import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendar, LucideMapPin, LucideMessageSquare, LucideUsers } from '@lucide/angular';
import type { PublicGroupData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { ArtistFace } from './artist-face';
import { Poster } from './poster';
import { ScoreOrb } from './score-orb';

/** Ce are în plus un grup public: evenimentele cu potrivirea ta, postările și gusturile membrilor. */
@Component({
  selector: 'app-public-group',
  imports: [ArtistFace, LucideCalendar, LucideMapPin, LucideMessageSquare, LucideUsers, Poster, RouterLink, ScoreOrb],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = group();
    @let t = i18n.t().groups;
    <section aria-labelledby="evenimente-grup">
      <h2 id="evenimente-grup">{{ t.publicEvents }}</h2>
      <p class="muted">{{ t.publicEventsNote }}</p>
      <ul class="events ticket-shadow">
        @for (event of g.events; track event.slug) {
          <li class="ticket" [class.going]="event.hostGoing">
            <app-poster [event]="event" />
            <div>
              <h3><a [routerLink]="['/evenimente', event.slug]">{{ event.title }}</a></h3>
              <p><svg lucideCalendar [size]="14" aria-hidden="true"></svg> {{ i18n.shortDates(event.startDate, event.endDate) }}</p>
              <p><svg lucideMapPin [size]="14" aria-hidden="true"></svg> {{ event.city }}</p>
              @if (event.hostGoing && g.owner; as owner) { <p class="host">{{ t.hostGoing(owner.name) }}</p> }
              <p class="fit"><svg lucideUsers [size]="14" aria-hidden="true"></svg> {{ t.groupFit(event.groupScore) }}</p>
            </div>
            <app-score-orb class="stub" [score]="event.score" [verdict]="event.verdict" />
          </li>
        } @empty { <li class="muted">{{ t.empty }}</li> }
      </ul>
    </section>

    <div class="columns">
      @if (g.posts.length > 0) {
        <section aria-labelledby="postari">
          <h2 id="postari"><svg lucideMessageSquare [size]="20" aria-hidden="true"></svg> {{ t.postsTitle }}</h2>
          <p class="muted">{{ t.postsNote }}</p>
          <ul class="posts">
            @for (post of g.posts; track $index) {
              <li class="panel">
                <app-artist-face [artist]="post" />
                <div>
                  <p><strong>{{ post.name }}</strong> <small>· {{ t.demoTag }} · {{ i18n.fullDate(post.date) }}</small></p>
                  @if (post.event; as event) { <p><a [routerLink]="['/evenimente', event.slug]">{{ event.title }}</a></p> }
                  <p>{{ post.text[i18n.locale()] }}</p>
                </div>
              </li>
            }
          </ul>
        </section>
      }
      @if (g.genres.length > 0) {
        <section aria-labelledby="gusturi-grup">
          <h2 id="gusturi-grup">{{ t.listensTitle }}</h2>
          <div class="panel">
            <ul class="bars">
              @for (item of g.genres; track item.genre) {
                <li><span>{{ i18n.t().genres[item.genre] }}</span><i [style.width.%]="item.share * 100"></i></li>
              }
            </ul>
            <ul class="artists">
              @for (artist of g.topArtists; track artist.name) { <li><app-artist-face [artist]="artist" /> {{ artist.name }}</li> }
            </ul>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    :host, section { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--space-3); }
    :host { gap: var(--space-6, 2rem); margin-top: var(--space-4); }
    h2 { display: flex; align-items: center; gap: var(--space-2); }
    .events { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 23rem), 1fr)); gap: var(--space-3); }
    .events li { position: relative; display: grid; grid-template-columns: 5.5rem minmax(0, 1fr) auto; gap: var(--space-3); transition: border-color var(--ease), translate var(--ease); }
    .events li:hover { translate: 0 -2px; border-color: var(--color-line-strong); }
    .events li > div { align-self: center; padding-block: 14px; }
    .events .stub { justify-content: center; min-width: 5.75rem; padding: 10px 14px; border-left: 2px dashed var(--color-perforation); }
    .events .going { border-color: color-mix(in srgb, var(--color-go) 45%, transparent); }
    .events app-poster { min-height: 7rem; margin: 6px 0 6px 6px; overflow: hidden; border-radius: var(--radius-sm); }
    h3 { font-size: var(--text-md); line-height: 1.25; }
    h3 a { text-decoration: none; }
    h3 a::after { content: ""; position: absolute; inset: 0; border-radius: var(--radius-md); }
    .events p { display: flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--color-text-muted); }
    .events .host { color: var(--color-go); font-weight: 650; }
    .events .fit { color: var(--color-no); font-weight: 650; }
    .columns { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: var(--space-5); }
    .columns > :only-child { grid-column: 1 / -1; }
    .posts, .bars { display: grid; gap: var(--space-3); }
    .posts li { display: grid; grid-template-columns: 3rem minmax(0, 1fr); gap: var(--space-3); }
    .posts div { display: grid; gap: var(--space-1); }
    app-artist-face { border-radius: 50%; }
    small { color: var(--color-text-muted); }
    .bars li { display: grid; grid-template-columns: 7rem 1fr; align-items: center; gap: var(--space-3); font-size: var(--text-sm); }
    .bars i { height: 10px; min-width: 6px; background: var(--gradient-brand); border-radius: var(--radius-pill); }
    .artists { display: grid; gap: var(--space-2); margin-top: var(--space-5); font-weight: 600; }
    .artists li { display: flex; align-items: center; gap: var(--space-3); }
    .artists app-artist-face { width: 2.25rem; }
    @media (max-width: 640px) {
      .events li { grid-template-columns: 5.5rem minmax(0, 1fr); }
      .events .stub { grid-column: 1 / -1; justify-content: flex-start; margin-inline: 16px; padding: 10px 0 18px; border-left: 0; border-top: 2px dashed var(--color-perforation); }
    }
    @media (max-width: 800px) { .columns { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class PublicGroup {
  readonly group = input.required<PublicGroupData>();
  protected readonly i18n = inject(I18n);
}
