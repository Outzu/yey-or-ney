import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-youtube-connect',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().youtube;
    <a class="button" href="/api/auth/youtube/start">{{ t.connect }}</a>
    <p class="muted small">
      {{ t.note }}
      <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">{{ t.terms }}</a> ·
      <a routerLink="/confidentialitate">{{ i18n.t().privacy.title }}</a>
    </p>
  `,
  styles: `
    :host { display: grid; justify-items: start; gap: var(--space-2); }
    p { max-width: 60ch; }
  `,
})
export class YouTubeConnect {
  protected readonly i18n = inject(I18n);
}
