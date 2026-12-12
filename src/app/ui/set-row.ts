import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Verdict } from '@/domain/matching';

/** Un rând din program sau din line-up: oră, artist, detaliu, procent. */
@Component({
  selector: 'li[appSetRow]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-verdict]': 'verdict()' },
  template: `
    @if (time(); as value) { <span class="time">{{ value }}</span> }
    <span class="artist"><strong>{{ artist() }}</strong><small><ng-content /></small></span>
    <span class="percent">{{ score() }}%</span>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: var(--space-4); padding-block: var(--space-3); border-top: 1px solid var(--color-line); }
    .time { width: 6.5rem; flex-shrink: 0; font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
    .artist { display: grid; flex: 1; min-width: 0; }
    small { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--space-3); font-size: var(--text-sm); color: var(--color-text-muted); }
    .percent { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--verdict); }
  `,
})
export class SetRowItem {
  readonly artist = input.required<string>();
  readonly score = input.required<number>();
  readonly verdict = input.required<Verdict>();
  readonly time = input<string>();
}
