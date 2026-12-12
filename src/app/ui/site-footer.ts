import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Locale } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { Logo } from './logo';

@Component({
  selector: 'app-site-footer',
  imports: [Logo, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().footer;
    @let nav = i18n.t().nav;
    <footer>
      <div class="grid">
        <div class="brand">
          <a class="logo" routerLink="/" [attr.aria-label]="nav.home"><app-logo /></a>
          <p>{{ t.tagline }}</p>
          <div class="languages" role="group" [attr.aria-label]="nav.language">
            <button type="button" lang="en" aria-label="English" [attr.aria-pressed]="i18n.locale() === 'en'" [disabled]="busy()" (click)="setLocale('en')">
              <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#012169" d="M0 0h60v30H0z" /><path stroke="#fff" stroke-width="6" d="m0 0 60 30m0-30L0 30" /><path stroke="#C8102E" stroke-width="3" d="m0 0 60 30m0-30L0 30" /><path stroke="#fff" stroke-width="10" d="M30 0v30M0 15h60" /><path stroke="#C8102E" stroke-width="6" d="M30 0v30M0 15h60" /></svg> EN
            </button>
            <button type="button" lang="ro" aria-label="Română" [attr.aria-pressed]="i18n.locale() === 'ro'" [disabled]="busy()" (click)="setLocale('ro')">
              <svg viewBox="0 0 3 2" preserveAspectRatio="none" aria-hidden="true"><path fill="#002B7F" d="M0 0h1v2H0z" /><path fill="#FCD116" d="M1 0h1v2H1z" /><path fill="#CE1126" d="M2 0h1v2H2z" /></svg> RO
            </button>
          </div>
          @if (failed()) { <p role="alert">{{ nav.failed }}</p> }
        </div>
        <nav [attr.aria-label]="t.discover">
          <h2>{{ t.discover }}</h2>
          @if (session.current().user) { <a routerLink="/">{{ nav.forYou }}</a> }
          <a routerLink="/evenimente">{{ nav.events }}</a>
        </nav>
        <nav [attr.aria-label]="t.account">
          <h2>{{ t.account }}</h2>
          <a routerLink="/cont">{{ session.current().user ? i18n.t().profile.mine : nav.signIn }}</a>
          @if (session.current().user; as user) {
            @if (!user.organizer) { <a routerLink="/bilete">{{ i18n.t().tickets.mine }}</a> }
            <a routerLink="/setari">{{ i18n.t().settings.title }}</a>
            @if (!user.organizer) { <a [routerLink]="[]" [queryParams]="{ gusturi: 1 }" queryParamsHandling="merge">{{ t.taste }}</a> }
          }
        </nav>
        <nav [attr.aria-label]="t.project">
          <h2>{{ t.project }}</h2>
          <a routerLink="/organizator">{{ i18n.t().nav.organizer }}</a>
          @if (session.current().user?.organizer) { <a routerLink="/organizator/vanzari">{{ i18n.t().tickets.sales }}</a> }
          <a routerLink="/confidentialitate">{{ i18n.t().privacy.title }}</a>
          <a routerLink="/credite-foto">{{ i18n.t().photoCredits.title }}</a>
          <a href="https://github.com/Outzu/yey-or-ney" target="_blank" rel="noopener noreferrer">{{ t.source }}</a>
        </nav>
      </div>
      <p class="bottom">© {{ year }} Yey or Ney · {{ t.licence }}</p>
    </footer>
  `,
  styles: `
    :host { --logo-height: 2.5rem; display: block; padding: 0 10px 15px; }
    footer { max-width: var(--page); margin-inline: auto; padding: 50px 30px 25px; background: var(--color-surface); border: 1px solid var(--color-line); border-radius: 15px; }
    .grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: var(--space-7); }
    .logo { display: inline-flex; }
    p { max-width: 26rem; margin-top: var(--space-3); font-size: var(--text-sm); color: var(--color-text-muted); }
    .languages { display: inline-flex; gap: 6px; margin-top: var(--space-4); padding: var(--space-1); background: var(--color-surface-raised); border-radius: 10px; }
    button { display: inline-flex; align-items: center; gap: 6px; min-height: 2.25rem; padding-inline: var(--space-3); background: none; border: 0; border-radius: var(--space-2); color: var(--color-text-muted); font-size: var(--text-sm); }
    button:hover, button[aria-pressed="true"] { background: var(--color-surface-active); }
    button[aria-pressed="true"] { color: var(--color-text); }
    button svg { width: 16px; height: 12px; border-radius: 2px; }
    nav { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
    h2 { margin-bottom: 6px; font-size: var(--text-md); font-weight: 600; letter-spacing: 0.02em; }
    nav a { color: var(--color-text-muted); font-size: var(--text-sm); text-decoration: none; }
    nav a:hover { color: var(--color-text); }
    .bottom { max-width: none; margin-top: 36px; padding-top: 20px; border-top: 1px solid var(--color-line); }
    @media (max-width: 768px) {
      footer { padding: 30px 20px 15px; }
      .grid { grid-template-columns: 1fr 1fr; gap: var(--space-6); }
      .brand { grid-column: 1 / -1; }
    }
  `,
})
export class SiteFooter {
  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  protected readonly year = new Date().getFullYear();
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);

  protected async setLocale(locale: Locale) {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await this.session.update({ locale });
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
