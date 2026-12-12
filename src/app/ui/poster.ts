import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18n } from '../core/i18n';

/** Afiș generat din slug: nu folosim afișele oficiale, care au drepturi de autor. */
@Component({
  selector: 'app-poster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'i18n.t().event.poster(title())',
    '[style.--main]': 'art().main',
    '[style.--second]': 'art().second',
  },
  template: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden="true">
      @for (bar of art().bars; track $index) {
        <rect [attr.x]="$index * 20 + 3" [attr.y]="200 - bar.height" width="14" [attr.height]="bar.height" [class.second]="bar.second" />
      }
    </svg>
    <div aria-hidden="true">
      <strong>{{ title() }}</strong>
      <span>{{ city() }}</span>
    </div>
  `,
  styles: `
    :host {
      display: block; position: relative; overflow: hidden; aspect-ratio: 16 / 10; container-type: inline-size;
      background: var(--color-surface-raised); border-radius: var(--radius-sm);
    }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    rect { fill: var(--main); opacity: 0.55; }
    rect.second { fill: var(--second); opacity: 0.8; }
    div {
      position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between;
      padding: 6cqi; background: var(--poster-shade);
    }
    strong { font-family: var(--font-display); font-weight: 800; font-size: 10cqi; line-height: 1.05; overflow-wrap: anywhere; }
    span { align-self: flex-start; padding: 0.2em 0.6em; background: var(--color-bg); font-weight: 600; font-size: max(0.8rem, 4cqi); }
  `,
})
export class Poster {
  readonly slug = input.required<string>();
  readonly title = input.required<string>();
  readonly city = input.required<string>();
  protected readonly i18n = inject(I18n);

  protected readonly art = computed(() => {
    let hash = 0;
    for (const char of this.slug()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
    const main = hash % 4;
    const second = (main + 1 + ((hash >>> 4) % 3)) % 4;
    return {
      main: `var(--poster-${main + 1})`,
      second: `var(--poster-${second + 1})`,
      bars: Array.from({ length: 16 }, (_, i) => ({
        height: 30 + Math.round(Math.abs(Math.sin(i * (0.5 + (hash % 7) / 8) + (hash % 11))) * 150),
        second: i % 5 === hash % 5,
      })),
    };
  });
}
