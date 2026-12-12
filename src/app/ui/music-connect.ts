import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCheck } from '@lucide/angular';
import { type AccountData, SERVICE_NAMES } from '@/domain/api';
import { I18n } from '../core/i18n';
import { BrandLogo } from './brand-logo';

/** Cardurile „Conectează Spotify” și „Conectează YouTube”, din chestionar și din setări. */
@Component({
  selector: 'app-music-connect',
  imports: [BrandLogo, LucideCheck, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().musicSources;
    @let a = account();
    <div class="cards">
      @for (source of a.musicSources; track source) {
        @let done = a.found?.sources?.includes(source);
        <div class="card" [class]="source" [class.done]="done">
          <span class="logo"><app-brand-logo [name]="source" [size]="26" /></span>
          <strong>{{ names[source] }}</strong>
          <p>{{ t.reads[source] }}</p>
          @if (done) { <p class="ok"><svg lucideCheck [size]="17" [strokeWidth]="3" aria-hidden="true"></svg> {{ t.done }}</p> }
          @else { <a class="button" [href]="'/api/music/' + source + '/start'"><app-brand-logo [name]="source" [size]="18" /> {{ t.connect(names[source]) }}</a> }
        </div>
      }
    </div>
    @if (a.musicSources.length > 0) {
      <p class="muted small">
        {{ t.note }}
        @if (a.musicSources.includes('youtube')) {
          {{ t.youtubeNote }} <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">{{ t.terms }}</a> ·
        }
        <a routerLink="/confidentialitate">{{ i18n.t().privacy.title }}</a>
      </p>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); width: 100%; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: var(--space-3); }
    .card { display: grid; grid-template-rows: auto auto 1fr auto; justify-items: start; gap: var(--space-2); padding: 1.25rem; background: rgb(255 255 255 / 0.04); border: 1px solid var(--color-line-strong); border-radius: 1.25rem; }
    .spotify { --brand: var(--color-spotify); --on-brand: var(--color-on-light); }
    .youtube { --brand: var(--color-youtube); --on-brand: var(--color-google); }
    .done { border-color: var(--color-go); }
    .logo { display: grid; place-items: center; width: var(--tap); height: var(--tap); color: var(--brand); background: color-mix(in srgb, var(--brand) 12%, transparent); border-radius: 14px; }
    strong { font-size: 1.0625rem; }
    .card p { font-size: var(--text-sm); color: var(--color-text-soft); }
    .button { margin-top: var(--space-2); background: var(--brand); border-color: transparent; color: var(--on-brand); font-weight: 700; }
    .button:hover { filter: brightness(1.08); }
    .card .ok { display: flex; align-items: center; gap: 6px; min-height: var(--tap); margin-top: var(--space-2); color: var(--color-go); font-weight: 700; }
    .small { max-width: 70ch; }
  `,
})
export class MusicConnect {
  readonly account = input.required<AccountData>();
  protected readonly i18n = inject(I18n);
  protected readonly names = SERVICE_NAMES;
}
