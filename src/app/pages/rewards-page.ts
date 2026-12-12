import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideCheck, LucideCoins, LucideCopy, LucideTicketPercent } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { RewardsData } from '@/domain/api';
import { feedTexts } from '../core/feed-texts';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-rewards-page',
  imports: [LucideCheck, LucideCoins, LucideCopy, LucideTicketPercent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let r = rewards();
    @let t = texts().rewards;
    <div class="head">
      <h1 class="gradient-text">{{ t.title }}</h1>
      <p class="muted">{{ t.lead }}</p>
    </div>

    <div class="ticket-shadow">
      <div class="ticket balance">
        <svg lucideCoins [size]="30" aria-hidden="true"></svg>
        <div>
          <p class="muted small">{{ t.balance }}</p>
          <p class="big">{{ t.points(r.points) }}</p>
        </div>
      </div>
    </div>
    <p class="status" role="status">{{ message() }}</p>

    <section class="panel">
      <h2>{{ t.earnTitle }}</h2>
      <h3>{{ t.dailyTitle }}</h3>
      <ul class="steps">
        @for (item of r.daily; track item.kind) {
          <li>
            <span class="check" aria-hidden="true"></span>
            <span class="label">{{ t.daily[item.kind] }} <small class="muted">{{ t.perDay(item.today, item.cap) }}</small></span>
            <strong>+{{ item.points }}</strong>
          </li>
        }
        <li>
          <span class="check" aria-hidden="true"></span>
          <span class="label">{{ t.review }}</span>
          <strong>+{{ r.reviewPoints }} <small>{{ t.perEvent }}</small></strong>
        </li>
      </ul>
      <p class="muted small">{{ t.dailyCap(r.today, r.dailyCap) }} {{ t.rules }}</p>
      <h3>{{ t.onceTitle }}</h3>
      <ul class="steps">
        @for (step of steps(); track step.kind) {
          <li [class.done]="step.done">
            <span class="check" aria-hidden="true">@if (step.done) { <svg lucideCheck [size]="16"></svg> }</span>
            <span class="label">{{ t.steps[step.kind] }} @if (step.progress) { <small class="muted">{{ step.progress }}</small> }</span>
            <strong>+{{ step.points }}</strong>
            @if (step.done) { <span class="visually-hidden">{{ t.done }}</span> }
          </li>
        }
      </ul>
      <p class="links"><a routerLink="/setari">{{ t.goSettings }}</a> · <a routerLink="/feed">{{ t.goFeed }}</a></p>
    </section>

    @if (r.earned.length > 0) {
      <section class="panel">
        <h2>{{ t.sourcesTitle }}</h2>
        <ul class="sources">
          @for (source of r.earned; track source.kind) {
            <li><span>{{ t.sources[source.kind] }}</span> <strong>{{ source.points }}</strong></li>
          }
        </ul>
      </section>
    }

    <section class="panel">
      <h2>{{ t.redeemTitle }}</h2>
      <ul class="rewards">
        @for (reward of r.rewards; track reward.cost) {
          <li>
            <svg lucideTicketPercent [size]="22" aria-hidden="true"></svg>
            <span class="label"><strong>{{ t.reward(reward.percent) }}</strong> <small class="muted">{{ t.cost(reward.cost) }}</small></span>
            <button class="button primary" type="button" [disabled]="busy() || !reward.affordable" (click)="redeem(reward.cost)">{{ t.redeem }}</button>
          </li>
        }
      </ul>
      @if (!r.rewards[0]?.affordable) { <p class="muted small">{{ t.notEnough }}</p> }
    </section>

    <section class="panel">
      <h2>{{ t.codesTitle }}</h2>
      <p class="muted small">{{ t.codesNote }}</p>
      <ul class="codes">
        @for (c of r.codes; track c.code) {
          <li [class.used]="c.used">
            <code>{{ c.code }}</code>
            <span>{{ t.reward(c.percent) }}</span>
            <span class="muted small">{{ c.used ? t.used : t.unused }}</span>
            @if (!c.used) {
              <button class="button" type="button" (click)="copy(c.code)"><svg lucideCopy [size]="15" aria-hidden="true"></svg> {{ t.copy }}</button>
            }
          </li>
        } @empty {
          <li class="muted">{{ t.noCodes }}</li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 44rem); justify-content: center; gap: var(--space-4); }
    .head p { margin-top: var(--space-2); }
    h1 { width: fit-content; }
    h2 { margin-bottom: var(--space-3); }
    .balance { display: flex; align-items: center; gap: var(--space-4); padding: 24px 28px; color: var(--color-maybe); }
    .balance p { color: var(--color-text); }
    .big { font-family: var(--font-display); font-size: 2.2rem; font-weight: 900; letter-spacing: -0.03em; }
    .status { font-weight: 600; }
    .status:empty { display: none; }
    .steps, .rewards, .codes { display: grid; gap: var(--space-2); }
    .steps li, .rewards li, .codes li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); min-height: var(--tap); }
    .label { flex: 1 1 9rem; min-width: 0; }
    .check { display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; border: 1px solid var(--color-line-strong); }
    .done .check { background: var(--color-go); border-color: transparent; color: var(--color-on-neon); }
    .done .label { color: var(--color-text-muted); text-decoration: line-through; }
    .steps strong { color: var(--color-maybe); }
    h3 { margin-block: var(--space-4) var(--space-2); font-size: var(--text-sm); font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: var(--color-text-muted); }
    h2 + h3 { margin-top: 0; }
    .label small { display: block; }
    .sources { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .sources li { display: flex; gap: var(--space-2); padding: 6px 14px; border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill); font-size: var(--text-sm); }
    .sources strong { color: var(--color-maybe); }
    .links { margin-top: var(--space-3); font-size: var(--text-sm); }
    .rewards svg { color: var(--color-go); }
    code { padding: 4px 10px; border: 1px dashed var(--color-line-strong); border-radius: var(--radius-sm); font-family: var(--font-display); font-weight: 800; letter-spacing: 0.08em; }
    .used code { text-decoration: line-through; opacity: 0.6; }
  `,
})
export class RewardsPage {
  readonly rewards = input.required<RewardsData>();
  protected readonly texts = feedTexts();
  /** Cele opt întrebări cu da și nu stau pe un singur rând. */
  protected readonly steps = computed(() => {
    const isAsk = (step: { kind: string }) => step.kind.startsWith('ask-');
    const asks = this.rewards().steps.filter(isAsk);
    const done = asks.filter((step) => step.done).length;
    const ask = {
      kind: 'ask',
      points: asks.reduce((sum, step) => sum + step.points, 0),
      done: done === asks.length,
      progress: `${done}/${asks.length}`,
    };
    return this.rewards().steps.flatMap((step) =>
      !isAsk(step) ? [{ ...step, progress: '' }] : step === asks[0] ? [ask] : [],
    );
  });
  protected readonly i18n = inject(I18n);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly message = signal('');

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().rewards.title} · Yey or Ney`));
  }

  protected async redeem(cost: number) {
    this.busy.set(true);
    this.message.set('');
    try {
      const { code } = await firstValueFrom(this.http.post<{ code: string }>('/api/rewards/redeem', { cost }));
      await this.router.navigateByUrl('/puncte', { onSameUrlNavigation: 'reload' });
      this.message.set(this.texts().rewards.created(code));
    } catch {
      this.message.set(this.texts().rewards.failed);
    } finally {
      this.busy.set(false);
    }
  }

  protected async copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      this.message.set(this.texts().rewards.copied);
    } catch {
      this.message.set(this.texts().rewards.failed);
    }
  }
}
