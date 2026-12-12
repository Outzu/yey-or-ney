import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import type { ProfileData } from '@/domain/api';
import { FanProfile } from '../ui/fan-profile';
import { NotFound } from './not-found';

/** Profilul public, /u/:handle. */
@Component({
  selector: 'app-profile-page',
  imports: [FanProfile, NotFound],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (profile(); as p) { <app-fan-profile [profile]="p" /> } @else { <app-not-found /> }
  `,
})
export class ProfilePage {
  readonly profile = input.required<ProfileData | null>();

  constructor() {
    const title = inject(Title);
    effect(() => {
      const profile = this.profile();
      if (profile) title.setTitle(`${profile.name} · Yey or Ney`);
    });
  }
}
