import { ChangeDetectionStrategy, Component, DOCUMENT, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { LucideCircleUser } from '@lucide/angular';
import { LOCALES, type Locale } from '@/domain/api';
import { I18n } from './core/i18n';
import { Session } from './core/session';

const LOCALE_NAMES: Record<Locale, string> = { ro: 'Română', en: 'English' };

@Component({
  selector: 'app-root',
  imports: [LucideCircleUser, RouterLink, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  template: `
    <header>
      <a class="skip" href="#continut" (click)="skip($event)">{{ i18n.t().nav.skip }}</a>
      <a class="logo" routerLink="/" [attr.aria-label]="i18n.t().nav.home">
        <span class="yey">Yey</span> or <span class="ney">Ney</span>
      </a>
      <div class="controls" [attr.aria-busy]="busy()">
        @if (session.current().user; as user) {
          <a class="account" routerLink="/cont" [attr.aria-label]="i18n.t().nav.account(user.name)">
            <svg lucideCircleUser [size]="20" aria-hidden="true"></svg> {{ user.name }}
          </a>
        } @else {
        <label>
          <span>{{ i18n.t().nav.listeningAs }}</span>
          <select #fan (change)="update({ fan: fan.value })">
            @for (option of session.current().fans; track option.id) {
              <option [value]="option.id" [selected]="option.id === session.current().fan.id">{{ option.name }}</option>
            }
          </select>
        </label>
        @if (session.current().signInOptions.length > 0) {
          <a class="account" routerLink="/cont">{{ i18n.t().nav.signIn }}</a>
        }
        }
        <label>
          <span>{{ i18n.t().nav.language }}</span>
          <select #language (change)="setLocale(language.value)">
            @for (locale of locales; track locale) {
              <option [value]="locale" [selected]="locale === i18n.locale()">{{ localeNames[locale] }}</option>
            }
          </select>
        </label>
      </div>
      @if (failed()) { <p role="alert">{{ i18n.t().nav.failed }}</p> }
    </header>
    <main id="continut" tabindex="-1"><router-outlet /></main>
  `,
})
export class App {
  protected readonly session = inject(Session);
  protected readonly i18n = inject(I18n);
  protected readonly locales = LOCALES;
  protected readonly localeNames = LOCALE_NAMES;
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  private readonly document = inject(DOCUMENT);

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.i18n.locale();
    });
  }

  // <base href="/"> ar trimite un link #ancoră pe prima pagină, deci mutăm focusul manual.
  protected skip(event: Event) {
    event.preventDefault();
    this.document.getElementById('continut')?.focus();
  }

  protected setLocale(value: string) {
    const locale = LOCALES.find((option) => option === value);
    if (locale) void this.update({ locale });
  }

  protected async update(change: Parameters<Session['update']>[0]) {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await this.session.update(change);
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
