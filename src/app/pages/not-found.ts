import { ChangeDetectionStrategy, Component, RESPONSE_INIT, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>404</h1>
    <p>{{ i18n.t().event.notFound }} <a routerLink="/">{{ i18n.t().event.back }}</a></p>
  `,
  styles: `
    h1 { font-size: var(--text-title); font-weight: 800; }
    p { margin-top: var(--space-4); font-size: var(--text-lg); }
  `,
})
export class NotFound {
  protected readonly i18n = inject(I18n);

  constructor() {
    const response = inject(RESPONSE_INIT, { optional: true });
    if (response) response.status = 404;
    inject(Title).setTitle('404 · Yey or Ney');
  }
}
