import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy, Component, DOCUMENT, computed, effect, inject, input, signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideCopy, LucideUserPlus } from '@lucide/angular';
import { type Observable, firstValueFrom } from 'rxjs';
import type { GroupData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { GroupEventCard } from '../ui/group-event-card';
import { NotFound } from './not-found';

@Component({
  selector: 'app-group-page',
  imports: [GroupEventCard, LucideArrowLeft, LucideCopy, LucideUserPlus, NotFound, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().groups;
    @if (group(); as g) {
      <a class="back" routerLink="/grupuri"><svg lucideArrowLeft [size]="16" aria-hidden="true"></svg> {{ t.back }}</a>
      <div class="head">
        <h1 class="gradient-text">{{ g.id ? g.name : t.demoName }}</h1>
        @if (!g.id) { <p class="muted">{{ t.demoGroupNote }}</p> }
      </div>
      <p class="status" role="status">{{ message() }}</p>

      <div class="top">
        <section class="panel">
          <h2>{{ t.membersTitle }}</h2>
          <ul class="members">
            @for (member of g.members; track $index) {
              <li [class]="member.kind" [class.waiting]="!member.hasTaste">
                {{ member.name }}
                @switch (member.kind) {
                  @case ('you') { <small>{{ t.you }}</small> }
                  @case ('demo') { <small>{{ t.demoTag }}</small> }
                }
                @if (!member.hasTaste) { <small>· {{ t.noTaste }}</small> }
              </li>
            }
          </ul>
          @if (g.id) {
            <button class="button" type="button" [attr.aria-pressed]="g.demoFriends" [disabled]="busy()" (click)="setDemoFriends(g.id, !g.demoFriends)">
              <svg lucideUserPlus [size]="16" aria-hidden="true"></svg> {{ t.demo }}
            </button>
            <p class="note">{{ t.demoNote }}</p>
          }
        </section>

        @if (g.code; as code) {
          <section class="panel">
            <h2>{{ t.invite }}</h2>
            <p class="note">{{ t.inviteNote }}</p>
            <p class="code"><small>{{ t.code }}</small> <strong>{{ code }}</strong></p>
            <p class="link">{{ inviteLink() }}</p>
            <button class="button primary" type="button" (click)="copy()">
              <svg lucideCopy [size]="16" aria-hidden="true"></svg> {{ t.copyLink }}
            </button>
          </section>
        }
      </div>

      @if (alone()) { <p class="panel">{{ t.alone }}</p> }

      <section aria-labelledby="evenimente-grup">
        <h2 id="evenimente-grup">{{ t.eventsTitle }}</h2>
        <p class="muted formula">{{ t.formula }}</p>
        @if (g.events.length === 0) {
          <p class="muted">{{ t.empty }}</p>
        } @else {
          <ul class="list ticket-shadow">
            @for (event of g.events; track event.slug) { <li><app-group-event-card [event]="event" /></li> }
          </ul>
        }
      </section>

      @if (g.id) {
        <div class="actions">
          <button class="button" type="button" [disabled]="busy()" (click)="leave(g.id)">{{ t.leave }}</button>
          @if (g.isOwner) {
            <button class="button" type="button" [disabled]="busy()" (click)="remove(g.id)">{{ t.delete }}</button>
          }
        </div>
      }
    } @else {
      <app-not-found />
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-5); }
    .back { display: inline-flex; align-items: center; gap: 6px; width: fit-content; color: var(--color-text-soft); font-size: var(--text-sm); text-decoration: none; }
    .back:hover { color: var(--color-text); }
    h1 { width: fit-content; overflow-wrap: anywhere; }
    .head p { margin-top: var(--space-2); }
    h2 { margin-bottom: var(--space-3); }
    .status { font-weight: 600; }
    .status:empty { display: none; }
    .top { display: grid; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); gap: var(--space-4); align-items: start; }
    .top .panel { display: grid; justify-items: start; gap: var(--space-3); }
    .top h2 { margin: 0; }
    .note { font-size: var(--text-sm); color: var(--color-text-muted); }
    .members { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .members li { display: inline-flex; align-items: baseline; gap: 5px; padding: 5px 12px; background: var(--color-surface-raised); border: 1px solid var(--color-line); border-radius: var(--radius-pill); font-size: var(--text-sm); font-weight: 600; }
    .members small { color: var(--color-text-muted); font-weight: 500; }
    .members .you { border-color: color-mix(in srgb, var(--color-go) 45%, transparent); color: var(--color-go); }
    .members .waiting { opacity: 0.7; }
    [aria-pressed="true"] { border-color: var(--color-go); color: var(--color-go); }
    .code { display: flex; align-items: baseline; gap: var(--space-2); }
    .code small { color: var(--color-text-muted); text-transform: uppercase; font-size: var(--text-xs); letter-spacing: 0.06em; }
    .code strong { font-family: var(--font-display); font-size: 1.75rem; letter-spacing: 0.18em; }
    .link { max-width: 100%; overflow-wrap: anywhere; font-size: var(--text-sm); color: var(--color-text-soft); }
    .formula { max-width: 70ch; margin-bottom: var(--space-4); font-size: var(--text-sm); }
    .list { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    .actions { display: flex; flex-wrap: wrap; gap: var(--space-3); }
  `,
})
export class GroupPage {
  readonly group = input.required<GroupData | null>();

  protected readonly i18n = inject(I18n);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly busy = signal(false);
  protected readonly message = signal('');

  protected readonly inviteLink = computed(() => {
    const code = this.group()?.code;
    return code ? `${this.document.location.origin}/grupuri/intra/${code}` : '';
  });
  /** Singur, fără prieteni demo: scorul grupului e chiar scorul tău. */
  protected readonly alone = computed(() => {
    const group = this.group();
    return !!group?.id && !group.demoFriends && group.members.length === 1;
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const group = this.group();
      if (group) title.setTitle(`${group.id ? group.name : this.i18n.t().groups.demoName} · Yey or Ney`);
    });
  }

  protected async copy() {
    try {
      await navigator.clipboard.writeText(this.inviteLink());
      this.message.set(this.i18n.t().groups.copied);
    } catch {
      this.message.set(this.i18n.t().groups.failed);
    }
  }

  protected async setDemoFriends(id: string, on: boolean) {
    if (await this.run(() => this.http.put(`/api/groups/${id}/demo`, { on }))) {
      await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
    }
  }

  protected async leave(id: string) {
    if (await this.run(() => this.http.delete(`/api/groups/${id}/members/me`))) {
      await this.router.navigateByUrl('/grupuri');
    }
  }

  protected async remove(id: string) {
    if (!confirm(this.i18n.t().groups.deleteConfirm)) return;
    if (await this.run(() => this.http.delete(`/api/groups/${id}`))) {
      await this.router.navigateByUrl('/grupuri');
    }
  }

  private async run(request: () => Observable<unknown>): Promise<boolean> {
    this.busy.set(true);
    this.message.set('');
    try {
      await firstValueFrom(request());
      return true;
    } catch {
      this.message.set(this.i18n.t().groups.failed);
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
