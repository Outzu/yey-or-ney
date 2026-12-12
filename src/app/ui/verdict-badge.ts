import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LucideCircleQuestionMark, LucideThumbsDown, LucideThumbsUp } from '@lucide/angular';
import type { Verdict } from '@/domain/matching';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-verdict-badge',
  imports: [LucideCircleQuestionMark, LucideThumbsDown, LucideThumbsUp],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-verdict]': 'verdict()' },
  template: `
    @switch (verdict()) {
      @case ('go') { <svg lucideThumbsUp [size]="16" aria-hidden="true"></svg> }
      @case ('maybe') { <svg lucideCircleQuestionMark [size]="16" aria-hidden="true"></svg> }
      @case ('no') { <svg lucideThumbsDown [size]="16" aria-hidden="true"></svg> }
    }
    {{ i18n.t().verdict[verdict()] }}
  `,
  styles: `
    :host {
      display: inline-flex; align-items: center; gap: var(--space-2);
      padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill);
      background: var(--verdict); color: var(--color-on-neon);
      font-family: var(--font-display); font-weight: 700; font-size: var(--text-sm);
    }
  `,
})
export class VerdictBadge {
  readonly verdict = input.required<Verdict>();
  protected readonly i18n = inject(I18n);
}
