import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import type { PhotoCreditData } from '@/domain/api';
import { I18n } from '../core/i18n';

/** Autorii și licențele pozelor de artiști, cerute de licențele Creative Commons. */
@Component({
  selector: 'app-photo-credits-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().photoCredits;
    <h1>{{ t.title }}</h1>
    <p class="muted">{{ t.note }}</p>
    <ul class="panel">
      @for (photo of credits(); track photo.source) {
        <li>
          <a [href]="photo.source" target="_blank" rel="noopener noreferrer">{{ photo.name }}</a>: {{ photo.author }},
          @if (photo.licenceUrl; as url) { <a [href]="url" target="_blank" rel="noopener noreferrer">{{ photo.licence }}</a> } @else { {{ photo.licence }} }
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    ul { display: grid; gap: var(--space-2); font-size: var(--text-sm); overflow-wrap: anywhere; }
  `,
})
export class PhotoCreditsPage {
  readonly credits = input.required<PhotoCreditData[]>();
  protected readonly i18n = inject(I18n);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().photoCredits.title} · Yey or Ney`));
  }
}
