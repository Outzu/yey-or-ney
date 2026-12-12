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
import type { ProfileData, SignInOption } from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { BrandLogo } from '../ui/brand-logo';
import { FanProfile } from '../ui/fan-profile';
import { OrganizerProfile } from '../ui/organizer-profile';
import { OrganizerSignIn } from '../ui/organizer-sign-in';

/** Profilul propriu sau, pentru vizitatori, biletul de autentificare. */
@Component({
  selector: 'app-account-page',
  imports: [BrandLogo, FanProfile, OrganizerProfile, OrganizerSignIn],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().account;
    @if (profile(); as p) {
      @if (session.current().user?.organizer) { <app-organizer-profile [profile]="p" [name]="session.current().user!.name" /> }
      @else { <app-fan-profile [profile]="p" /> }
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
              <a class="button" [class]="option" [href]="startUrl(option)"><app-brand-logo [name]="option" /> {{ t[option] }}</a>
            }
          } @empty { <p>{{ t.unavailable }}</p> }
          @if (session.current().signInOptions.length) { <app-organizer-sign-in (signedIn)="organizerIn()" /> }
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
  /** Codul grupului din invitație; după autentificare, utilizatorul revine la ea. */
  readonly cod = input<string>();
  /** Comanda începută fără cont, la care revine după autentificare. */
  readonly comanda = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  private readonly failed = signal(false);
  private readonly invite = computed(() => normalizeCode(this.cod() ?? ''));
  protected readonly status = computed(() => {
    const t = this.i18n.t().account;
    if (this.failed()) return t.failed;
    return t.errors[this.eroare() ?? ''] ?? (this.invite() ? t.invite : undefined);
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const t = this.i18n.t();
      title.setTitle(`${this.profile() ? t.profile.mine : t.account.signInTitle} · Yey or Ney`);
    });
  }

  protected startUrl(option: SignInOption) {
    const code = this.invite();
    const order = this.comanda();
    const back = order ? `?comanda=${encodeURIComponent(order)}` : code ? `?cod=${code}` : '';
    return `/api/auth/${option}/start${back}`;
  }

  protected async organizerIn() {
    await this.session.load();
    const order = this.comanda();
    const code = this.invite();
    await this.router.navigateByUrl(order ? `/comanda/${encodeURIComponent(order)}` : code ? `/grupuri/intra/${code}` : '/organizator');
  }

  protected async signInLocally() {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await firstValueFrom(this.http.post('/api/auth/local', {}));
      await this.session.load();
      const order = this.comanda();
      if (order) return void (await this.router.navigate(['/comanda', order]));
      const code = this.invite();
      await this.router.navigateByUrl(code ? `/grupuri/intra/${code}?gusturi=1` : '/?gusturi=1');
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
