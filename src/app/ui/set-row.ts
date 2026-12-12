import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LucideStar } from '@lucide/angular';
import type { Verdict } from '@/domain/matching';
import { Session } from '../core/session';

/** Un rând din program sau din line-up: oră, artist, detaliu, procent. */
@Component({
  selector: 'li[appSetRow]',
  imports: [LucideStar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-verdict]': 'session.scored() ? verdict() : null', '[class.plan]': 'session.scored() && inPlan()', '[class.plain]': '!session.scored()', '[class.timed]': 'time()' },
  template: `
    @if (time(); as value) { <span class="time">{{ value }}</span> }
    <span class="face" aria-hidden="true">@if (photo(); as src) { <img [src]="src" alt="" loading="lazy" /> } @else { {{ artist().charAt(0) }} }</span>
    <span class="artist">
      <strong>@if (session.scored() && inPlan()) { <svg lucideStar [size]="16" aria-hidden="true"></svg> }{{ artist() }}</strong>
      <small><ng-content /></small>
    </span>
    @if (session.scored()) { <span class="match"><b>{{ score() }}%</b><span class="meter"><span [style.width.%]="score()"></span></span></span> }
  `,
  styles: `
    :host {
      display: grid; grid-template-columns: 44px 1fr 170px; align-items: center; gap: 14px; margin-bottom: var(--space-2); padding: 14px 18px;
      background: var(--color-surface); border: 1px solid var(--color-line); border-radius: var(--space-4);
    }
    :host(.timed) { grid-template-columns: 120px 44px 1fr 170px; }
    :host(.plain) { grid-template-columns: 44px 1fr; }
    :host(.plain.timed) { grid-template-columns: 120px 44px 1fr; }
    .face {
      display: grid; place-items: center; width: 44px; height: 44px; overflow: hidden; border-radius: 50%; font-weight: 800;
      background: var(--color-surface-raised); color: var(--color-text-muted); box-shadow: 0 0 0 1px var(--color-line-strong);
    }
    .face img { width: 100%; height: 100%; object-fit: cover; }
    :host(:hover) { border-color: var(--color-line-strong); }
    :host(.plan) { border-color: color-mix(in srgb, var(--color-go) 35%, transparent); box-shadow: inset 3px 0 0 var(--color-go); }
    .time { font-weight: 600; font-variant-numeric: tabular-nums; color: var(--color-text-soft); }
    .artist { display: grid; min-width: 0; }
    strong { display: flex; align-items: center; gap: 6px; }
    small { display: flex; flex-wrap: wrap; column-gap: var(--space-3); font-size: var(--text-sm); color: var(--color-text-muted); }
    .match { display: grid; grid-template-columns: 40px 1fr; align-items: center; gap: 10px; }
    b { text-align: right; font-size: var(--text-sm); font-variant-numeric: tabular-nums; color: var(--verdict); }
    .meter { height: 6px; background: var(--color-line); border-radius: var(--radius-pill); overflow: hidden; }
    .meter span { display: block; height: 100%; background: var(--verdict); border-radius: inherit; }
    @media (max-width: 720px) {
      :host, :host(.timed), :host(.plain), :host(.plain.timed) { grid-template-columns: 44px 1fr; gap: 6px 12px; }
      .time, .match { grid-column: 1 / -1; }
      .time { order: -1; }
      b { text-align: left; }
    }
  `,
})
export class SetRowItem {
  protected readonly session = inject(Session);
  readonly artist = input.required<string>();
  readonly photo = input<string | null>(null);
  readonly score = input.required<number>();
  readonly verdict = input.required<Verdict>();
  readonly time = input<string>();
  readonly inPlan = input(false);
}
