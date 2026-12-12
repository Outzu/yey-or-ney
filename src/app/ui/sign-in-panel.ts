import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideMessageSquarePlus } from '@lucide/angular';
import { I18n } from '../core/i18n';

/** Bara arătată vizitatorilor acolo unde e nevoie de cont; mesajul vine ca text în interior. */
@Component({
  selector: 'app-sign-in-panel',
  imports: [LucideMessageSquarePlus, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'panel' },
  template: `
    <span class="icon" aria-hidden="true"><svg lucideMessageSquarePlus [size]="20"></svg></span>
    <p><ng-content /></p>
    <a class="button primary" routerLink="/cont">{{ i18n.t().nav.signIn }}</a>
  `,
  styles: `
    :host {
      display: flex; align-items: center; gap: 14px; padding: 20px 22px 22px;
      background: radial-gradient(120% 90% at 0 0, color-mix(in srgb, var(--color-no) 9%, transparent), transparent 55%), var(--color-surface);
    }
    .icon { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 50%; background: color-mix(in srgb, var(--color-no) 16%, transparent); color: var(--color-no); }
    p { flex: 1; min-width: 0; }
    .button { border-radius: var(--radius-pill); }
    @media (max-width: 560px) {
      :host { flex-wrap: wrap; padding: 16px; }
      p { flex-basis: calc(100% - 58px); }
      .button { margin-left: 58px; }
    }
  `,
})
export class SignInPanel {
  protected readonly i18n = inject(I18n);
}
