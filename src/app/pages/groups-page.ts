import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideChevronRight, LucideCrown, LucideGlobe, LucideLock, LucideUsers } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { GroupsData } from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import { Coins } from '../core/coins';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { ArtistFace } from '../ui/artist-face';
import { SignInPanel } from '../ui/sign-in-panel';
import { PublicGroupCard } from '../ui/public-group-card';

@Component({
  selector: 'app-groups-page',
  imports: [ArtistFace, LucideChevronRight, LucideCrown, LucideGlobe, LucideLock, LucideUsers, PublicGroupCard, RouterLink, SignInPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().groups;
    <div class="head">
      <h1 class="hero">{{ t.heading }}</h1>
      <p class="muted">{{ t.lead }}</p>
    </div>
    <p class="status" role="status">{{ status() }}</p>

    @if (data().groups; as mine) {
      <div class="panel forms">
        <form (submit)="$event.preventDefault(); create(name.value, open())">
          <h2>{{ t.create }}</h2>
          <div class="row">
            <input #name class="field" type="text" maxlength="40" required [attr.aria-label]="t.createName" [placeholder]="t.createPlaceholder" />
            <fieldset aria-describedby="nota-vizibilitate">
              <legend class="visually-hidden">{{ t.visibility }}</legend>
              <label><input type="radio" name="visibility" [checked]="!open()" (change)="open.set(false)" /><svg lucideLock [size]="15" aria-hidden="true"></svg> {{ t.private }}</label>
              <label><input type="radio" name="visibility" [checked]="open()" (change)="open.set(true)" /><svg lucideGlobe [size]="15" aria-hidden="true"></svg> {{ t.public }}</label>
            </fieldset>
            <button class="button primary" type="submit" [disabled]="busy()">{{ t.createSubmit }}</button>
          </div>
          <small id="nota-vizibilitate" aria-live="polite">{{ open() ? t.publicNote : t.privateNote }}</small>
        </form>
        <form class="join" (submit)="$event.preventDefault(); join(code.value)">
          <h2>{{ t.join }}</h2>
          <div class="row">
            <input #code class="field code" type="text" maxlength="8" required autocomplete="off" autocapitalize="characters" spellcheck="false" [attr.aria-label]="t.joinLabel" placeholder="ABC123" />
            <button class="button" type="submit" [disabled]="busy()">{{ t.joinSubmit }}</button>
          </div>
        </form>
      </div>

      <section aria-labelledby="ale-tale">
        <h2 id="ale-tale">{{ t.yours }}</h2>
        @if (mine.length === 0) {
          <p class="muted">{{ t.none }}</p>
        } @else {
          <ul class="groups">
            @for (group of mine; track group.id) {
              <li>
                <a class="panel" [routerLink]="['/grupuri', group.id]">
                  <span class="icon">@if (group.photo; as photo) { <img [src]="photo" alt="" /> } @else { <svg lucideUsers [size]="28" aria-hidden="true"></svg> }</span>
                  <span class="text">
                    <strong>{{ group.name }}</strong>
                    <small>{{ t.members(group.members) }}</small>
                  </span>
                  <em class="kind" [class.open]="group.isPublic">{{ group.isPublic ? t.public : t.private }}</em>
                  <span class="foot">
                    <span class="faces">@for (face of group.faces; track $index) { <app-artist-face [artist]="face" /> }</span>
                    @if (group.isOwner) { <span class="mine"><svg lucideCrown [size]="13" aria-hidden="true"></svg> {{ t.owner }}</span> }
                    <svg class="chevron" lucideChevronRight [size]="18" aria-hidden="true"></svg>
                  </span>
                </a>
              </li>
            }
          </ul>
        }
      </section>
    } @else {
      @if (session.current().signInOptions.length > 0) {
        <app-sign-in-panel>{{ t.signIn }}</app-sign-in-panel>
      } @else {
        <p class="muted">{{ t.unavailable }}</p>
      }
      <section class="panel visitor">
        <div>
          <h2>{{ t.demo }}</h2>
          <p class="muted">{{ t.demoGroupNote }}</p>
        </div>
        <a class="button" routerLink="/grupuri/demo">{{ t.demoVisitor }}</a>
      </section>
    }

    <section aria-labelledby="publice">
      <h2 id="publice" class="with-icon"><svg lucideGlobe [size]="20" aria-hidden="true"></svg> {{ t.publicTitle }}</h2>
      <p class="muted">{{ t.publicLead }}</p>
      <ol class="public ticket-shadow">
        @for (group of data().publicGroups; track group.id; let i = $index) {
          <li><app-public-group-card [group]="group" [rank]="i + 1" /></li>
        }
      </ol>
    </section>

    <section class="panel">
      <h2>{{ t.formulaTitle }}</h2>
      <p class="muted">{{ t.formula }}</p>
    </section>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-5); }
    .head p { margin-top: var(--space-2); }
    .hero { font-family: var(--font-display); font-size: var(--text-hero); font-weight: 900; letter-spacing: -0.04em; line-height: 1.05; }
    .status { font-weight: 600; }
    .status:empty { display: none; }
    h2 { margin-bottom: var(--space-3); }
    .forms { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 16rem); gap: var(--space-4) var(--space-5); padding: var(--space-4); }
    form { display: grid; align-content: start; gap: var(--space-2); min-width: 0; }
    form h2 { margin: 0; font-size: var(--text-md); }
    form small { color: var(--color-text-muted); }
    .row { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .row .field { flex: 1 1 10rem; width: 0; min-width: 0; }
    .join { padding-left: var(--space-5); border-left: 1px solid var(--color-line); }
    .join .field { flex-basis: 6rem; }
    .code { text-transform: uppercase; letter-spacing: 0.15em; font-family: var(--font-display); }
    .groups { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: var(--space-3); }
    /* Toate cardurile au aceleași trei zone: poza cu numele, eticheta în colț și rândul de jos cu membrii. */
    .groups li { display: grid; }
    .groups a { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: auto 1fr; align-items: center; gap: var(--space-3) var(--space-3); padding: var(--space-4); text-decoration: none; transition: border-color var(--ease); }
    .groups a:hover { border-color: var(--color-go); }
    .icon { display: grid; place-items: center; width: 4rem; height: 4rem; flex: none; border-radius: 50%; background: color-mix(in srgb, var(--color-go) 14%, transparent); color: var(--color-go); }
    .icon img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .text { display: grid; gap: 2px; min-width: 0; flex: 1; }
    .text strong { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-height: 1.2; overflow-wrap: anywhere; }
    .text small { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; color: var(--color-text-muted); }
    fieldset { display: flex; margin: 0; padding: 3px; border: 1px solid var(--color-line); border-radius: var(--radius-md); }
    fieldset label { position: relative; display: flex; align-items: center; gap: 6px; padding: 0 var(--space-3); border-radius: var(--radius-sm); font-size: var(--text-sm); font-weight: 600; color: var(--color-text-muted); cursor: pointer; }
    fieldset input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
    fieldset label:has(:checked) { background: var(--color-surface-active); color: var(--color-go); }
    fieldset label:has(:focus-visible) { outline: 2px solid var(--color-go); outline-offset: 2px; }
    .foot { grid-column: 1 / -1; align-self: end; display: flex; align-items: center; gap: var(--space-3); min-height: 2rem; padding-top: var(--space-3); border-top: 1px dashed var(--color-line); }
    .faces { display: flex; align-items: center; padding-right: 8px; }
    .mine { display: inline-flex; align-items: center; gap: 5px; font-size: var(--text-xs); color: var(--color-text-muted); }
    .kind { align-self: start; padding: 3px 10px; border-radius: var(--radius-pill); background: rgb(255 255 255 / 0.06); font-size: var(--text-xs); color: var(--color-text-muted); }
    .kind.open { background: color-mix(in srgb, var(--color-go) 14%, transparent); color: var(--color-go); }
    .faces app-artist-face { width: 1.75rem; margin-right: -8px; border: 2px solid var(--color-surface); border-radius: 50%; font-size: var(--text-xs); }
    em { font-style: normal; font-weight: 650; color: var(--color-no); }
    .with-icon { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-1); }
    .with-icon svg { color: var(--color-go); }
    .public { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); margin-top: var(--space-4); }
    @media (max-width: 800px) {
      .forms { grid-template-columns: minmax(0, 1fr); }
      .join { padding: var(--space-4) 0 0; border: 0; border-top: 1px solid var(--color-line); }
    }
    @media (max-width: 640px) {
      form:not(.join) .field { flex-basis: 100%; }
      form:not(.join) .button { flex: 1; }
      fieldset { min-height: var(--tap); }
    }
    .chevron { margin-left: auto; color: var(--color-text-muted); }
    .visitor { display: grid; justify-items: start; gap: var(--space-4); }
    .visitor h2 { margin-bottom: var(--space-1); }
  `,
})
export class GroupsPage {
  readonly data = input.required<GroupsData>();

  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly coins = inject(Coins);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly status = signal('');
  /** Grupul nou e public? */
  protected readonly open = signal(false);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().groups.title} · Yey or Ney`));
  }

  protected async create(name: string, isPublic: boolean) {
    if (!name.trim()) return;
    this.busy.set(true);
    this.status.set('');
    try {
      const { id, earned } = await firstValueFrom(
        this.http.post<{ id: string; earned?: number }>('/api/groups', { name, isPublic }),
      );
      await this.router.navigate(['/grupuri', id]);
      this.coins.pop(earned);
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.error : undefined;
      const t = this.i18n.t().groups;
      this.status.set(t.errors[code] ?? t.failed);
    } finally {
      this.busy.set(false);
    }
  }

  protected async join(value: string) {
    const code = normalizeCode(value);
    if (!code) {
      this.status.set(this.i18n.t().groups.badCode);
      return;
    }
    await this.router.navigate(['/grupuri/intra', code]);
  }
}
