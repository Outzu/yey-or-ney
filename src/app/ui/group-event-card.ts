import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendar, LucideMapPin } from '@lucide/angular';
import type { GroupEventData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Poster } from './poster';
import { ScoreOrb } from './score-orb';

/** Biletul unui eveniment văzut de grup: scorul fiecărui membru și scorul grupului pe cotor. */
@Component({
  selector: 'app-group-event-card',
  imports: [LucideCalendar, LucideMapPin, Poster, RouterLink, ScoreOrb],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let e = event();
    @let t = i18n.t().groups;
    <article class="ticket">
      <app-poster [event]="e" />
      <div class="body">
        @if (e.fictional) { <span class="badge">{{ i18n.t().event.fictional }}</span> }
        <h3><a [routerLink]="['/evenimente', e.slug]">{{ e.title }}</a></h3>
        <p class="meta">
          <span><svg lucideCalendar [size]="16" aria-hidden="true"></svg> {{ i18n.dates(e.startDate, e.endDate) }}</span>
          <span><svg lucideMapPin [size]="16" aria-hidden="true"></svg> {{ e.venue }}, {{ e.city }}</span>
        </p>
        <ul [attr.aria-label]="t.membersTitle">
          @for (member of e.members; track $index) {
            <li [attr.data-verdict]="member.verdict" [attr.aria-label]="t.memberScore(member.name, member.score)">
              <span aria-hidden="true">{{ member.name }}</span> <b aria-hidden="true">{{ member.score }}%</b>
            </li>
          }
        </ul>
        @if (e.members.length > 1) {
          <p class="least">{{ t.leastSatisfied(e.leastSatisfied.name, e.leastSatisfied.score) }}</p>
        }
      </div>
      <div class="stub">
        <app-score-orb [score]="e.score" [verdict]="e.verdict" />
      </div>
    </article>
  `,
  styles: `
    article { position: relative; display: grid; grid-template-columns: 220px 1fr auto; transition: border-color var(--ease), translate var(--ease); }
    article:hover { translate: 0 -2px; border-color: var(--color-line-strong); }
    app-poster { margin: 6px; min-height: 10rem; border-radius: var(--radius-md); }
    .body { display: grid; align-content: center; gap: 10px; min-width: 0; padding: 20px 24px; }
    h3 { font-size: 1.375rem; font-weight: 750; }
    h3 a { text-decoration: none; }
    h3 a::after { content: ""; position: absolute; inset: 0; border-radius: var(--radius-lg); }
    h3 a:focus-visible { outline: none; }
    h3 a:focus-visible::after { outline: 2px solid var(--color-go); outline-offset: -8px; }
    .meta { display: flex; flex-wrap: wrap; gap: 6px 18px; color: var(--color-text-soft); font-size: var(--text-sm); }
    .meta span { display: inline-flex; align-items: center; gap: 7px; }
    .meta svg { color: var(--color-text-muted); }
    ul { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    li {
      display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; font-size: var(--text-sm); font-weight: 500;
      background: color-mix(in srgb, var(--verdict) 10%, transparent); border: 1px solid color-mix(in srgb, var(--verdict) 35%, transparent); border-radius: var(--radius-pill);
    }
    li b { color: var(--verdict); font-weight: 800; font-variant-numeric: tabular-nums; }
    .least { font-size: var(--text-sm); color: var(--color-text-soft); }
    .stub { display: grid; align-content: center; justify-items: center; min-width: 9rem; padding: 20px 24px 20px 28px; border-left: 2px dashed var(--color-perforation); }
    @media (max-width: 1000px) {
      article { grid-template-columns: 160px 1fr; }
      .stub { grid-column: 1 / -1; display: flex; justify-content: flex-start; margin-inline: 20px; padding: 14px 0 20px; border-left: 0; border-top: 2px dashed var(--color-perforation); }
    }
    @media (max-width: 720px) {
      article { grid-template-columns: minmax(0, 1fr); }
      app-poster { aspect-ratio: 16 / 9; min-height: 0; }
      .body { padding: 14px 18px 16px; }
      h3 { font-size: 1.2rem; }
    }
  `,
})
export class GroupEventCard {
  readonly event = input.required<GroupEventData>();
  protected readonly i18n = inject(I18n);
}
