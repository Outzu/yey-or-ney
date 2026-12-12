import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import {
  LucideCalendarDays, LucideCoins, LucideExternalLink, LucideMessageSquareText, LucideSlidersHorizontal, LucideSparkles, LucideTicket,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { MAX_PASSWORD, MIN_PASSWORD, type OrganizerData } from '@/domain/organizer';
import { I18n } from '../core/i18n';
import { organizerTexts } from '../core/organizer-texts';
import { Session } from '../core/session';
import { OrganizerNav } from '../ui/organizer-nav';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Panoul organizatorului: cifrele mari, evenimentele lui cu vânzările și ciornele. */
@Component({
  selector: 'app-organizer-page',
  imports: [
    LucideCalendarDays, LucideCoins, LucideExternalLink, LucideMessageSquareText, LucideSlidersHorizontal, LucideSparkles, LucideTicket,
    NgTemplateOutlet, OrganizerNav, RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let o = organizer();
    @let t = texts().panel;
    <app-organizer-nav />
    <header class="hero od-hero">
      <div>
        <p class="kicker">{{ t.title }}</p>
        <h1 class="title">{{ t.hello(session.current().user?.name ?? o.name) }}</h1>
        <p class="muted small">{{ o.email }}</p>
      </div>
      <a class="button primary" routerLink="/organizator/constructor"><svg lucideSparkles [size]="18" aria-hidden="true"></svg> {{ t.builderButton }}</a>
    </header>
    @if (o.demo) { <p class="muted small">{{ t.demo }}</p> }
    <p class="status" role="status">{{ message() }}</p>

    <ul class="kpis">
      <li class="kpi"><svg lucideCalendarDays aria-hidden="true"></svg><strong>{{ upcoming().length }}</strong><span>{{ t.kActive }}</span></li>
      <li class="kpi"><svg lucideTicket aria-hidden="true"></svg><strong>{{ i18n.count(totals().sold) }}</strong><span>{{ t.kSold }}</span></li>
      <li class="kpi"><svg lucideCoins aria-hidden="true"></svg><strong>{{ i18n.money(totals().net) }}</strong><span>{{ t.kNet }}</span></li>
      <li class="kpi"><svg lucideSlidersHorizontal aria-hidden="true"></svg><strong>{{ o.drafts.length }}</strong><span>{{ t.kDrafts }}</span></li>
    </ul>

    <div class="od-grid">
      <div class="od-main">
        <section>
          <h2>{{ t.events }}</h2>
          <ul class="od-list">
            @for (event of upcoming(); track event.slug) {
              <ng-container [ngTemplateOutlet]="card" [ngTemplateOutletContext]="{ event }" />
            } @empty { <li class="card muted">{{ t.noEvents }}</li> }
          </ul>
        </section>

        <section>
          <h2>{{ t.drafts }}</h2>
          <ul class="od-list">
            @for (draft of o.drafts; track draft.id) {
              <li class="card od-draft">
                <div class="what">
                  <strong>{{ draft.title }}</strong>
                  <span class="muted small">{{ i18n.fullDate(draft.startDate) }}@if (draft.city) { · {{ draft.city }}} · {{ t.sets(draft.sets) }}</span>
                </div>
                <a class="button" routerLink="/organizator/constructor" [queryParams]="{ ciorna: draft.id }">{{ t.edit }}</a>
                @if (draft.sets > 1) { <a class="button" [routerLink]="['/organizator/program', draft.id]">{{ t.program }}</a> }
                <button class="button" type="button" [disabled]="busy()" (click)="remove(draft)">{{ t.remove }}</button>
              </li>
            } @empty { <li class="card muted">{{ t.noDrafts }}</li> }
          </ul>
        </section>

        @if (past().length) {
          <details>
            <summary>{{ t.past(past().length) }}</summary>
            <ul class="od-list">
              @for (event of past(); track event.slug) {
                <ng-container [ngTemplateOutlet]="card" [ngTemplateOutletContext]="{ event }" />
              }
            </ul>
          </details>
        }
      </div>

      <aside class="od-side">
        @if (upcoming()[0]; as next) {
          <section class="card od-next">
            <p class="kicker">{{ t.next }}</p>
            <h2><a [routerLink]="['/evenimente', next.slug]">{{ next.title }}</a></h2>
            <p>{{ i18n.shortDates(next.startDate, next.endDate) }} · {{ next.city }}</p>
            <p class="od-days">{{ t.inDays(daysTo(next.startDate)) }}</p>
            @if (next.real) { <p class="small">{{ t.real }}</p> }
          </section>
        }
        <section class="card">
          <p class="kicker">{{ t.payout }}</p>
          <p class="od-payout">{{ i18n.money(totals().net) }}</p>
          <p class="muted small">{{ t.payoutNote }}</p>
          <a class="button" routerLink="/organizator/vanzari">{{ t.sales }}</a>
        </section>
        @if (!o.demo) {
          <details class="card">
            <summary>{{ t.password }}</summary>
            <form #form (submit)="changePassword($event, form, current.value, next.value)">
              <input class="visually-hidden" type="email" autocomplete="username" [value]="o.email" readonly tabindex="-1" aria-hidden="true" />
              <label for="pw-current">{{ t.current }}</label>
              <input #current id="pw-current" class="field" type="password" autocomplete="current-password" required [maxLength]="max" />
              <label for="pw-next">{{ texts().signIn.newPassword(min) }}</label>
              <input #next id="pw-next" class="field" type="password" autocomplete="new-password" required [minLength]="min" [maxLength]="max" />
              <button class="button" type="submit" [disabled]="busy()">{{ t.password }}</button>
            </form>
          </details>
        }
      </aside>
    </div>

    <ng-template #card let-event="event">
      <li class="card od-event">
        <a class="od-poster" [routerLink]="['/evenimente', event.slug]" tabindex="-1" aria-hidden="true">
          @if (event.photo) { <img [src]="event.photo" alt="" loading="lazy" /> } @else { <span>{{ event.title.slice(0, 1) }}</span> }
        </a>
        <div class="what">
          <strong>{{ event.title }}</strong>
          <span class="muted small">{{ i18n.shortDates(event.startDate, event.endDate) }} · {{ event.city }}</span>
          <span class="od-chips">
            <span class="chip" [attr.data-state]="event.ended ? 'ended' : event.sales ? 'sale' : 'none'">{{ event.ended ? t.ended : event.sales ? t.onSale : t.noTickets }}</span>
            @if (event.real) { <span class="chip" data-state="real">{{ t.real }}</span> }
          </span>
          @if (event.sales; as s) {
            <span class="od-bar" aria-hidden="true"><i [style.width.%]="(s.sold / s.capacity) * 100"></i><i class="held" [style.width.%]="(s.held / s.capacity) * 100"></i></span>
            <span class="muted small">{{ t.soldOf(i18n.count(s.sold), i18n.count(s.capacity)) }}@if (s.held) { · {{ t.heldNow(i18n.count(s.held)) }}}</span>
          }
        </div>
        <strong class="od-money">{{ event.sales ? i18n.money(event.sales.net) : '' }}</strong>
        <div class="od-tools">
          @if (event.sales) {
            <a class="icon" routerLink="/organizator/vanzari" [queryParams]="{ eveniment: event.slug }" [attr.aria-label]="t.eventSales + ': ' + event.title" [title]="t.eventSales"><svg lucideCoins [size]="18" aria-hidden="true"></svg></a>
          }
          @if (event.ended) {
            <a class="icon" [routerLink]="['/organizator/raport', event.slug]" [attr.aria-label]="t.summary + ': ' + event.title" [title]="t.summary"><svg lucideMessageSquareText [size]="18" aria-hidden="true"></svg></a>
          } @else if (event.hasProgram) {
            <a class="icon" [routerLink]="['/organizator/program', event.slug]" [attr.aria-label]="t.program + ': ' + event.title" [title]="t.program"><svg lucideSlidersHorizontal [size]="18" aria-hidden="true"></svg></a>
          }
          <a class="icon" [routerLink]="['/evenimente', event.slug]" [attr.aria-label]="t.view + ': ' + event.title" [title]="t.view"><svg lucideExternalLink [size]="18" aria-hidden="true"></svg></a>
        </div>
      </li>
    </ng-template>
  `,
  styles: `
    h2 { margin-bottom: 12px; font-size: var(--text-lg); }
    .od-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; align-items: start; gap: 18px; }
    .od-main, .od-side { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
    .od-list { display: grid; gap: 10px; }
    .od-event { display: grid; grid-template-columns: 84px minmax(0, 1fr) auto auto; align-items: center; gap: 14px; padding: 12px 16px 12px 12px; }
    .od-poster {
      display: grid; place-items: center; aspect-ratio: 3 / 4; overflow: hidden; border-radius: 12px;
      background: linear-gradient(160deg, color-mix(in srgb, var(--color-no) 55%, black), color-mix(in srgb, var(--color-go) 22%, black));
      font: 900 2rem var(--font-display);
    }
    .od-poster img { width: 100%; height: 100%; object-fit: cover; }
    .what { display: grid; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
    .od-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { padding: 2px 9px; border-radius: var(--radius-pill); background: var(--color-surface-active); font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
    .chip[data-state='sale'] { background: color-mix(in srgb, var(--color-go) 16%, transparent); color: var(--color-go); }
    .chip[data-state='real'] { background: color-mix(in srgb, var(--color-maybe) 14%, transparent); color: var(--color-maybe); }
    .od-bar { display: flex; height: 8px; overflow: hidden; background: var(--color-line-strong); border-radius: var(--radius-pill); }
    .od-bar i { background: var(--color-go); }
    .od-bar .held { background: var(--color-maybe); }
    .od-money { font: 800 var(--text-lg) var(--font-display); text-align: right; white-space: nowrap; }
    .od-tools { display: flex; gap: 6px; }
    .icon { display: grid; place-items: center; width: 38px; height: 38px; border: 1px solid var(--color-line-strong); border-radius: 12px; color: var(--color-text-soft); }
    .icon:hover { background: var(--color-surface-raised); color: var(--color-text); }
    .od-draft { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .od-draft .what { flex: 1 1 14rem; }
    .od-next { display: grid; gap: 6px; background: linear-gradient(150deg, color-mix(in srgb, var(--color-no) 34%, var(--color-surface)), var(--color-surface) 75%); border-color: color-mix(in srgb, var(--color-no) 40%, transparent); }
    .od-next h2 a { text-decoration: none; }
    .od-next h2 { margin: 0; font: 800 1.5rem / 1.1 var(--font-display); overflow-wrap: anywhere; }
    .od-days { font-weight: 800; color: var(--color-no); }
    .od-payout { margin-block: 6px; font: 800 2rem / 1.1 var(--font-display); letter-spacing: -0.03em; }
    .od-side .button { margin-top: 12px; }
    summary { min-height: var(--tap); align-content: center; font-weight: 700; cursor: pointer; }
    details > .od-list { margin-top: 10px; }
    form { display: grid; justify-items: start; gap: var(--space-2); margin-top: var(--space-3); }
    form .field { width: 100%; }
    label { font-size: var(--text-sm); color: var(--color-text-muted); }
    @media (max-width: 860px) {
      .od-grid { grid-template-columns: minmax(0, 1fr); }
      .od-event { grid-template-columns: 64px minmax(0, 1fr); }
      .od-money { grid-column: 1 / -1; text-align: left; }
      .od-money:empty { display: none; }
      .od-tools { grid-column: 1 / -1; }
      .icon { width: var(--tap); height: var(--tap); }
    }
  `,
})
export class OrganizerPage {
  readonly organizer = input.required<OrganizerData>();
  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  protected readonly texts = organizerTexts();
  protected readonly min = MIN_PASSWORD;
  protected readonly max = MAX_PASSWORD;
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly upcoming = computed(() => this.organizer().events.filter((event) => !event.ended));
  protected readonly past = computed(() => this.organizer().events.filter((event) => event.ended).reverse());
  protected readonly totals = computed(() => this.organizer().events.reduce(
    (sum, { sales }) => ({ sold: sum.sold + (sales?.sold ?? 0), net: sum.net + (sales?.net ?? 0) }), { sold: 0, net: 0 },
  ));
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  /** Fixată la deschiderea paginii, ca serverul și browserul să afișeze același număr de zile. */
  private readonly today = Date.parse(new Date().toISOString().slice(0, 10));

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().panel.title} · Yey or Ney`));
  }

  protected daysTo(day: string) {
    return Math.round((Date.parse(day) - this.today) / DAY_MS);
  }

  protected async remove(draft: OrganizerData['drafts'][number]) {
    if (!confirm(this.texts().panel.confirm(draft.title))) return;
    await this.run(async () => {
      await firstValueFrom(this.http.delete(`/api/organizer/drafts/${draft.id}`));
      await this.router.navigateByUrl('/organizator', { onSameUrlNavigation: 'reload' });
    });
  }

  protected async changePassword(event: Event, form: HTMLFormElement, current: string, next: string) {
    event.preventDefault();
    await this.run(async () => {
      await firstValueFrom(this.http.put('/api/organizer/password', { current, next }));
      form.reset();
      this.message.set(this.texts().panel.passwordDone);
    });
  }

  private async run(action: () => Promise<void>) {
    this.busy.set(true);
    this.message.set('');
    try {
      await action();
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      const t = this.texts();
      this.message.set(status === 409 ? t.panel.passwordWrong : status === 429 ? t.signIn.errors[429]! : t.failed);
    } finally {
      this.busy.set(false);
    }
  }
}
