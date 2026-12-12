import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideChevronRight, LucideCrown, LucideUsers } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { GroupSummary } from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';

@Component({
  selector: 'app-groups-page',
  imports: [LucideChevronRight, LucideCrown, LucideUsers, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().groups;
    <div class="head">
      <h1 class="hero">{{ t.heading }}</h1>
      <p class="muted">{{ t.lead }}</p>
    </div>
    <p class="status" role="status">{{ status() }}</p>

    @if (data(); as d) {
      <div class="forms">
        <form class="panel" (submit)="$event.preventDefault(); create(name.value)">
          <h2>{{ t.create }}</h2>
          <label>{{ t.createName }}
            <input #name class="field" type="text" maxlength="40" required [placeholder]="t.createPlaceholder" />
          </label>
          <button class="button primary" type="submit" [disabled]="busy()">{{ t.createSubmit }}</button>
        </form>
        <form class="panel" (submit)="$event.preventDefault(); join(code.value)">
          <h2>{{ t.join }}</h2>
          <label>{{ t.joinLabel }}
            <input #code class="field code" type="text" maxlength="8" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123" />
          </label>
          <button class="button" type="submit" [disabled]="busy()">{{ t.joinSubmit }}</button>
        </form>
      </div>

      <section aria-labelledby="ale-tale">
        <h2 id="ale-tale">{{ t.yours }}</h2>
        @if (d.groups.length === 0) {
          <p class="muted">{{ t.none }}</p>
        } @else {
          <ul class="groups">
            @for (group of d.groups; track group.id) {
              <li>
                <a class="panel" [routerLink]="['/grupuri', group.id]">
                  <span class="icon">@if (group.photo; as photo) { <img [src]="photo" alt="" /> } @else { <svg lucideUsers [size]="20" aria-hidden="true"></svg> }</span>
                  <span class="text">
                    <strong>{{ group.name }}</strong>
                    <small>{{ t.members(group.members) }}@if (group.isOwner) { · <svg lucideCrown [size]="13" aria-hidden="true"></svg> {{ t.owner }} }</small>
                  </span>
                  <svg class="chevron" lucideChevronRight [size]="18" aria-hidden="true"></svg>
                </a>
              </li>
            }
          </ul>
        }
      </section>
    } @else {
      <section class="panel visitor">
        @if (session.current().signInOptions.length > 0) {
          <a class="button primary" [routerLink]="'/cont'">{{ t.signIn }}</a>
        } @else {
          <p class="muted">{{ t.unavailable }}</p>
        }
        <div>
          <h2>{{ t.demo }}</h2>
          <p class="muted">{{ t.demoGroupNote }}</p>
        </div>
        <a class="button" routerLink="/grupuri/demo">{{ t.demoVisitor }}</a>
      </section>
    }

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
    .forms { display: grid; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); gap: var(--space-4); }
    form { display: grid; align-content: start; justify-items: start; gap: var(--space-3); }
    form h2 { margin: 0; }
    label { display: grid; gap: var(--space-2); width: 100%; font-weight: 600; }
    label input { width: 100%; font-weight: 400; }
    .code { text-transform: uppercase; letter-spacing: 0.15em; font-family: var(--font-display); }
    .groups { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: var(--space-3); }
    .groups a { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-4); text-decoration: none; transition: border-color var(--ease); }
    .groups a:hover { border-color: var(--color-go); }
    .icon { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; flex: none; border-radius: 50%; background: color-mix(in srgb, var(--color-go) 14%, transparent); color: var(--color-go); }
    .icon img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .text { display: grid; gap: 2px; min-width: 0; flex: 1; }
    .text strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .text small { display: inline-flex; align-items: center; gap: 4px; color: var(--color-text-muted); }
    .chevron { color: var(--color-text-muted); }
    .visitor { display: grid; justify-items: start; gap: var(--space-4); }
    .visitor h2 { margin-bottom: var(--space-1); }
  `,
})
export class GroupsPage {
  readonly data = input.required<{ groups: GroupSummary[] } | null>();

  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly status = signal('');

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().groups.title} · Yey or Ney`));
  }

  protected async create(name: string) {
    if (!name.trim()) return;
    this.busy.set(true);
    this.status.set('');
    try {
      const { id } = await firstValueFrom(this.http.post<{ id: string }>('/api/groups', { name }));
      await this.router.navigate(['/grupuri', id]);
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
