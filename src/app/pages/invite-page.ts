import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideUsers } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { InviteData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';

/** Ce vede cine primește linkul: numele grupului și butonul de intrare. */
@Component({
  selector: 'app-invite-page',
  imports: [LucideUsers, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().groups;
    <div class="ticket-shadow">
      <div class="ticket">
        @if (invite(); as inv) {
          <div class="top">
            <span class="icon"><svg lucideUsers [size]="26" aria-hidden="true"></svg></span>
            <h1>{{ t.inviteTitle(inv.name) }}</h1>
            <p class="muted">{{ t.inviteBy(inv.owner, t.members(inv.members)) }}</p>
          </div>
          <p class="status" role="status">{{ message() }}</p>
          @if (session.current().user) {
            @if (inv.isMember) { <p class="muted">{{ t.alreadyMember }}</p> }
            <button class="button primary" type="button" [disabled]="busy()" (click)="join(inv.code)">
              {{ inv.isMember ? t.openGroup : t.joinGroup }}
            </button>
          } @else {
            <a class="button primary" routerLink="/cont" [queryParams]="{ cod: inv.code }">{{ t.signInToJoin }}</a>
          }
          <p class="muted small">{{ t.formula }}</p>
        } @else {
          <h1>{{ t.join }}</h1>
          <p class="muted">{{ t.badCode }}</p>
          <a class="button" routerLink="/grupuri">{{ t.back }}</a>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: grid; place-items: center; }
    .ticket { display: grid; gap: var(--space-4); width: min(100%, 30rem); padding: 30px 28px 32px; text-align: center; }
    .top { display: grid; justify-items: center; gap: var(--space-2); padding-bottom: 18px; border-bottom: 2px dashed var(--color-perforation); }
    .icon { display: grid; place-items: center; width: 3.5rem; height: 3.5rem; border-radius: 50%; background: color-mix(in srgb, var(--color-go) 14%, transparent); color: var(--color-go); }
    h1 { font-size: 1.6rem; overflow-wrap: anywhere; }
    .status { font-weight: 600; }
    .status:empty { display: none; }
  `,
})
export class InvitePage {
  readonly invite = input.required<InviteData | null>();

  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly message = signal('');

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().groups.title} · Yey or Ney`));
  }

  protected async join(code: string) {
    this.busy.set(true);
    this.message.set('');
    try {
      const { id } = await firstValueFrom(this.http.post<{ id: string }>('/api/groups/join', { code }));
      await this.router.navigate(['/grupuri', id]);
    } catch (error) {
      const reason = error instanceof HttpErrorResponse ? error.error?.error : undefined;
      const t = this.i18n.t().groups;
      this.message.set(t.errors[reason] ?? t.failed);
    } finally {
      this.busy.set(false);
    }
  }
}
