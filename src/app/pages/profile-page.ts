import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { ProfileData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { NotFound } from './not-found';

@Component({
  selector: 'app-profile-page',
  imports: [NotFound, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().profile;
    @if (profile(); as p) {
      <h1 class="gradient-text">{{ p.name }}</h1>
      @if (p.artists; as artists) {
        <section class="panel">
          <h2>{{ t.artists }}</h2>
          <ul class="artists">
            @for (artist of artists; track artist) { <li>{{ artist }}</li> } @empty { <li class="none">{{ t.noArtists }}</li> }
          </ul>
        </section>
      }
      @if (p.events; as events) {
        <section class="panel">
          <h2>{{ t.events }}</h2>
          <ul>
            @for (event of events; track event.slug) {
              <li><a [routerLink]="['/evenimente', event.slug]">{{ event.title }}</a></li>
            } @empty { <li class="none">{{ t.noEvents }}</li> }
          </ul>
        </section>
      }
    } @else {
      <app-not-found />
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    h1 { width: fit-content; }
    h2 { margin-bottom: var(--space-3); }
    .artists { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .artists li:not(.none) { padding: 5px 12px; background: var(--color-surface-raised); border: 1px solid var(--color-line); border-radius: var(--radius-pill); }
    .none { color: var(--color-text-muted); }
  `,
})
export class ProfilePage {
  readonly profile = input.required<ProfileData | null>();
  protected readonly i18n = inject(I18n);

  constructor() {
    const title = inject(Title);
    effect(() => {
      const profile = this.profile();
      if (profile) title.setTitle(`${profile.name} · Yey or Ney`);
    });
  }
}
