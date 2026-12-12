import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { ProfileData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { BrandLogo } from '../ui/brand-logo';
import { FanProfile } from '../ui/fan-profile';

/** Profilul propriu sau, pentru vizitatori, biletul de autentificare. */
@Component({
  selector: 'app-account-page',
  imports: [BrandLogo, FanProfile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().account;
    @if (profile(); as p) {
      <app-fan-profile [profile]="p" />
    } @else {
      <div class="login ticket-shadow">
        <div class="ticket">
          <div class="head">
            <h1>{{ t.signInTitle }}</h1>
            <p class="muted">{{ t.signInNote }}</p>
          </div>
          @if (status(); as status) { <p class="status" role="status">{{ status }}</p> }
          @for (option of session.current().signInOptions; track option) {
            @if (option === 'local') {
              <button class="button primary" type="button" [disabled]="busy()" (click)="signInLocally()">{{ t.local }}</button>
            } @else {
              <a class="button" [class]="option" [href]="'/api/auth/' + option + '/start'"><app-brand-logo [name]="option" /> {{ t[option] }}</a>
            }
          } @empty { <p>{{ t.unavailable }}</p> }
        </div>
      </div>
    }
  `,
  styles: `
    .login { display: grid; place-items: center; }
    .login .ticket { display: grid; gap: 14px; width: min(100%, 28.75rem); padding: 30px 28px 32px; }
    .head { padding-bottom: 18px; text-align: center; border-bottom: 2px dashed var(--color-perforation); }
    .head p { margin-top: 6px; }
    .status { font-weight: 600; }
    .google { background: var(--color-google); color: var(--color-on-light); border-color: transparent; }
    .spotify { background: var(--color-spotify); color: var(--color-on-light); border-color: transparent; }
  `,
})
export class AccountPage {
  readonly profile = input.required<ProfileData | null>();
  /** Motivul eșecului, pus în URL de server după autentificare. */
  readonly eroare = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  private readonly failed = signal(false);
  protected readonly status = computed(() => {
    const t = this.i18n.t().account;
    return this.failed() ? t.failed : t.errors[this.eroare() ?? ''];
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const t = this.i18n.t();
      title.setTitle(`${this.profile() ? t.profile.mine : t.account.signInTitle} · Yey or Ney`);
    });
  }

  protected async signInLocally() {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await firstValueFrom(this.http.post('/api/auth/local', {}));
      await this.session.load();
      await this.router.navigateByUrl('/?gusturi=1');
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
