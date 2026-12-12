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
      <h1>{{ p.name }}</h1>
      @if (p.artists; as artists) {
        <h2>{{ t.artists }}</h2>
        <ul class="artists">
          @for (artist of artists; track artist) { <li>{{ artist }}</li> } @empty { <li class="none">{{ t.noArtists }}</li> }
        </ul>
      }
      @if (p.events; as events) {
        <h2>{{ t.events }}</h2>
        <ul>
          @for (event of events; track event.slug) {
            <li><a [routerLink]="['/evenimente', event.slug]">{{ event.title }}</a></li>
          } @empty { <li class="none">{{ t.noEvents }}</li> }
        </ul>
      }
    } @else {
      <app-not-found />
    }
  `,
  styles: `
    h1 { font-size: var(--text-hero); font-weight: 800; overflow-wrap: anywhere; }
    h2 { margin-block: var(--space-7) var(--space-3); font-size: var(--text-lg); }
    .artists { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-5); font-size: var(--text-lg); }
    .none { font-size: var(--text-md); color: var(--color-text-muted); }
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
