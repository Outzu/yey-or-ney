import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Verdict } from '@/domain/matching';
import { I18n } from '../core/i18n';

const LENGTH = 2 * Math.PI * 26;

@Component({
  selector: 'app-score-ring',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'i18n.t().event.match(score())',
    '[attr.data-verdict]': 'verdict()',
    '[class.large]': 'large()',
  },
  template: `
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="26" />
      @if (score() > 0) {
        <circle class="value" cx="30" cy="30" r="26" [attr.stroke-dasharray]="dash()" />
      }
    </svg>
    <span aria-hidden="true">{{ score() }}%</span>
  `,
  styles: `
    :host { --size: 3.75rem; position: relative; display: grid; place-items: center; flex-shrink: 0; width: var(--size); height: var(--size); }
    :host(.large) { --size: 6.5rem; }
    svg { position: absolute; inset: 0; transform: rotate(-90deg); overflow: visible; }
    circle { fill: none; stroke-width: 5; stroke: var(--color-line); }
    circle.value { stroke: var(--verdict); stroke-linecap: round; filter: drop-shadow(0 0 4px var(--verdict)); }
    span { font-weight: 700; font-size: var(--text-sm); font-variant-numeric: tabular-nums; }
    :host(.large) span { font-size: var(--text-xl); }
  `,
})
export class ScoreRing {
  readonly score = input.required<number>();
  readonly verdict = input.required<Verdict>();
  readonly large = input(false);
  protected readonly i18n = inject(I18n);
  protected readonly dash = computed(() => `${(this.score() / 100) * LENGTH} ${LENGTH}`);
}
