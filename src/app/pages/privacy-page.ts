import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-privacy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().privacy;
    <h1>{{ t.title }}</h1>
    @for (section of t.sections; track section.title) {
      <section class="panel">
        <h2>{{ section.title }}</h2>
        <p>{{ section.text }}</p>
        @for (link of section.links ?? []; track link.href) {
          <p><a [href]="link.href" target="_blank" rel="noopener noreferrer">{{ link.label }}</a></p>
        }
      </section>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    p { max-width: 70ch; margin-top: var(--space-2); color: var(--color-text-soft); }
  `,
})
export class PrivacyPage {
  protected readonly i18n = inject(I18n);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().privacy.title} · Yey or Ney`));
  }
}
