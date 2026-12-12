import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import {
  LucideBanknote, LucideCalendarClock, LucideCalendarRange, LucideChartColumn, LucideExternalLink, LucideFileChartColumn, LucideHourglass,
  LucideTicket, LucideWallet, LucideWandSparkles, LucideWrench,
} from '@lucide/angular';
import { firstValueFrom, type Observable } from 'rxjs';
import { MAX_PASSWORD, MIN_PASSWORD, type OrganizerData, type OrganizerEvent } from '@/domain/organizer';
import { I18n } from '../core/i18n';
import { organizerPanelTexts } from '../core/organizer-panel-texts';
import { organizerTexts } from '../core/organizer-texts';
import { Session } from '../core/session';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Panoul organizatorului: cifrele mari, evenimentele lui cu vânzările și ciornele. */
@Component({
  selector: 'app-organizer-page',
  imports: [
    LucideBanknote, LucideCalendarClock, LucideCalendarRange, LucideChartColumn, LucideExternalLink, LucideFileChartColumn, LucideHourglass,
    LucideTicket, LucideWallet, LucideWandSparkles, LucideWrench, NgTemplateOutlet, RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let o = organizer();
    @let t = texts().panel;
    @let p = panel().panel;
    @let sum = totals();
    <header class="od-hero">
      <div>
        <p class="kicker">{{ p.kicker }}</p>
        <h1>{{ t.hello(session.current().user?.name ?? o.name) }}</h1>
        <p class="muted">{{ p.counts(upcoming().length, past().length) }}</p>
        @if (o.demo) { <p class="muted small od-demonote">{{ t.demo }}</p> }
      </div>
      <div class="od-ctas">
        <a class="button ghost" routerLink="/organizator/unelte"><svg lucideWrench [size]="18" aria-hidden="true"></svg> {{ p.tools }}</a>
        <a class="button primary" routerLink="/organizator/constructor"><svg lucideWandSparkles [size]="18" aria-hidden="true"></svg> {{ p.builder }}</a>
      </div>
    </header>
    <p class="status" role="status">{{ message() }}</p>

    <section class="od-kpis" [attr.aria-label]="p.kicker">
      <div class="od-card od-kpi go"><svg lucideTicket aria-hidden="true"></svg><span>{{ p.kSold }}</span><strong>{{ i18n.count(sum.sold) }}</strong><small>{{ p.paidOrders(sum.orders) }}</small></div>
      <div class="od-card od-kpi maybe"><svg lucideHourglass aria-hidden="true"></svg><span>{{ p.kHeld }}</span><strong>{{ i18n.count(sum.held) }}</strong><small>{{ p.heldNote }}</small></div>
      <div class="od-card od-kpi"><svg lucideBanknote aria-hidden="true"></svg><span>{{ p.kGross }}</span><strong class="money">{{ i18n.money(sum.gross) }}</strong><small>{{ p.grossNote }}</small></div>
      <div class="od-card od-kpi stay"><svg lucideWallet aria-hidden="true"></svg><span>{{ p.kNet }}</span><strong class="money">{{ i18n.money(sum.net) }}</strong><small>{{ p.netNote }}</small></div>
    </section>

    <div class="od-grid">
      <div class="od-main">
        <h2 class="od-h">{{ p.soon }} <span>{{ upcoming().length }}</span></h2>
        <div class="od-list">
          @for (event of upcoming(); track event.slug) {
            <ng-container [ngTemplateOutlet]="card" [ngTemplateOutletContext]="{ event }" />
          } @empty {
            <div class="od-card od-empty"><p>{{ p.empty }}</p><a class="button primary" routerLink="/organizator/constructor">{{ p.openBuilder }}</a></div>
          }
        </div>

        <h2 class="od-h od-h-next">{{ p.drafts }} <span>{{ o.drafts.length }}</span></h2>
        <div class="od-list">
          @for (draft of o.drafts; track draft.id) {
            <article class="od-card od-draft">
              <div class="od-ev-body">
                <h3><a routerLink="/organizator/constructor" [queryParams]="{ ciorna: draft.id }">{{ draft.title }}</a></h3>
                <p class="od-ev-meta"><span>{{ i18n.fullDate(draft.startDate) }}</span>@if (draft.city) { <span class="dot">·</span><span>{{ draft.city }}</span> }<span class="dot">·</span><span>{{ t.sets(draft.sets) }}</span></p>
              </div>
              <div class="od-draft-actions">
                <a class="button" routerLink="/organizator/constructor" [queryParams]="{ ciorna: draft.id }">{{ t.edit }}</a>
                @if (draft.sets > 1) { <a class="button" [routerLink]="['/organizator/program', draft.id]">{{ t.program }}</a> }
                @if (draft.sets) { <a class="button" [routerLink]="['/organizator/public', draft.id]">{{ panel().audience.open }}</a> }
                @if (draft.published) {
                  <a class="button" [routerLink]="['/evenimente', draft.published]">{{ panel().publish.page }}</a>
                } @else if (draft.sets) {
                  <button class="button primary" type="button" [disabled]="busy()" (click)="publish(draft)">{{ panel().publish.publish }}</button>
                }
                <button class="button" type="button" [disabled]="busy()" (click)="remove(draft)">{{ t.remove }}</button>
              </div>
            </article>
          } @empty { <div class="od-card od-empty"><p>{{ t.noDrafts }}</p></div> }
        </div>

        @if (past().length) {
          <details class="od-past">
            <summary class="od-h">{{ p.past }} <span>{{ past().length }}</span></summary>
            <div class="od-list">
              @for (event of past(); track event.slug) {
                <ng-container [ngTemplateOutlet]="card" [ngTemplateOutletContext]="{ event }" />
              }
            </div>
          </details>
        }
      </div>

      <aside class="od-side">
        @if (upcoming()[0]; as next) {
          <a class="od-card od-next" [routerLink]="tool(next)">
            <svg lucideCalendarClock aria-hidden="true"></svg>
            <span class="muted small">{{ p.next }}</span>
            <b>{{ next.title }}</b>
            <span class="od-next-in">{{ t.inDays(daysTo(next.startDate)) }}</span>
          </a>
        }
        <section class="od-card od-payout">
          <h2>{{ p.payouts }} <span class="demotag">DEMO</span></h2>
          <div class="od-net"><span class="muted small">{{ p.netFor }}</span><strong class="go-text">{{ i18n.money(sum.net) }}</strong></div>
          <dl>
            <div><dt>{{ p.kGross }}</dt><dd>{{ i18n.money(sum.gross) }}</dd></div>
            <div><dt>− {{ p.discounts }}</dt><dd>{{ i18n.money(sum.discount) }}</dd></div>
            <div><dt>{{ p.buyerFee }}</dt><dd class="muted">{{ p.buyerFeeValue }}</dd></div>
            <div><dt>{{ p.connect }}</dt><dd>{{ p.connectValue }}</dd></div>
          </dl>
          @for (event of payable(); track event.slug) {
            <p class="od-payline small"><b>{{ event.title }}</b><span class="muted">{{ p.payline(i18n.fullDate(payDay(event.endDate))) }}</span></p>
          }
          <p class="muted od-paynote">{{ p.payoutNote }}</p>
        </section>
        @if (!o.demo) {
          <details class="od-card od-password">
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
      @let state = stateOf(event);
      <article class="od-card od-ev" [attr.data-state]="state">
        <a class="od-ev-poster" [routerLink]="tool(event)" tabindex="-1" aria-hidden="true">
          @if (event.photo) { <img [src]="event.photo" alt="" loading="lazy" /> } @else { <span>{{ event.title.slice(0, 1) }}</span> }
        </a>
        <div class="od-ev-body">
          <div class="od-ev-meta">
            <span class="od-chip" [attr.data-state]="state">{{ state === 'live' ? p.live : state === 'past' ? p.ended : state === 'on' ? p.onSale : p.noTickets }}</span>
            <span>{{ i18n.shortDates(event.startDate, event.endDate) }}</span><span class="dot">·</span><span>{{ event.city }}</span>
            @if (event.real) { <span class="od-chip" data-state="real">{{ p.real }}</span> }
            @if (event.published) { <span class="od-chip" data-state="on">{{ panel().publish.published }}</span> }
          </div>
          <h3><a [routerLink]="tool(event)">{{ event.title }}</a></h3>
          @if (event.sales; as s) {
            @let percent = full(s);
            <div class="od-fill" role="img" [attr.aria-label]="p.full(percent)">
              <span class="paid" [style.width.%]="(s.sold / s.capacity) * 100"></span><span class="held" [style.width.%]="(s.held / s.capacity) * 100"></span>
            </div>
            <p class="od-fillline"><b>{{ p.full(percent) }}</b><span>{{ p.soldHeld(i18n.count(s.sold), i18n.count(s.held)) }}</span><span class="muted">· {{ p.from(i18n.money(s.from)) }}</span></p>
          }
        </div>
        @if (event.sales; as s) {
          <dl class="od-ev-money">
            <div><dt>{{ p.gross }}</dt><dd>{{ i18n.money(s.gross) }}</dd></div>
            <div><dt>{{ p.net }}</dt><dd class="go-text">{{ i18n.money(s.net) }}</dd></div>
          </dl>
        } @else { <span></span> }
        <div class="od-ev-actions">
          @if (event.ended) {
            <a [routerLink]="['/organizator/raport', event.slug]" [title]="p.report"><svg lucideFileChartColumn aria-hidden="true"></svg> <span>{{ panel().nav.report }}</span></a>
          } @else if (event.hasProgram) {
            <a [routerLink]="['/organizator/program', event.slug]" [title]="p.program"><svg lucideCalendarRange aria-hidden="true"></svg> <span>{{ panel().nav.program }}</span></a>
          }
          @if (event.sales) {
            <a routerLink="/organizator/vanzari" [queryParams]="{ eveniment: event.slug }" [title]="p.sales"><svg lucideChartColumn aria-hidden="true"></svg> <span>{{ p.sales }}</span></a>
          }
          <a [routerLink]="['/evenimente', event.slug]" [title]="p.page"><svg lucideExternalLink aria-hidden="true"></svg> <span>{{ p.page }}</span></a>
          @if (event.published) { <button type="button" [disabled]="busy()" (click)="unpublish(event)">{{ panel().publish.unpublish }}</button> }
        </div>
      </article>
    </ng-template>
  `,
  styles: `
    :host { gap: 0; }
    dl, dd { margin: 0; }
    .od-hero { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 18px 24px; margin: 18px 0 26px; }
    .od-hero > div:first-child { min-width: 0; flex: 1 1 22rem; }
    .od-hero h1 { margin: 2px 0 6px; font: 900 clamp(32px, 5vw, 48px) / 1 var(--font-display); letter-spacing: -0.035em; overflow-wrap: anywhere; }
    .od-demonote { max-width: 46rem; margin-top: 2px; }
    .od-ctas { display: flex; flex-wrap: wrap; gap: 10px; }
    .od-kpis { margin-bottom: 30px; }
    .od-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; align-items: start; gap: 26px; }
    .od-main { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; min-width: 0; }
    /* Coloana din dreapta începe sub titlul listei, pe linia primului eveniment. */
    .od-main > .od-h:first-child { height: 28px; }
    .od-side { position: sticky; top: 92px; margin-top: 42px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .od-h { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 20px; letter-spacing: -0.02em; }
    .od-h span { padding: 2px 9px; background: rgb(255 255 255 / 0.07); border-radius: 999px; color: var(--color-text-muted); font-size: 12px; font-weight: 700; letter-spacing: 0; }
    .od-h-next { margin-top: 18px; }
    .od-list { display: grid; gap: 12px; }
    .od-ev { display: grid; grid-template-columns: 84px minmax(0, 1fr) auto auto; align-items: center; gap: 18px; padding: 14px 16px 14px 14px; transition: box-shadow 0.2s; }
    .od-ev:hover { box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-no) 35%, transparent), 0 18px 34px -24px rgb(0 0 0 / 0.9); }
    .od-ev-poster {
      display: grid; place-items: center; width: 84px; aspect-ratio: 3 / 4; overflow: hidden; border-radius: 12px;
      background: linear-gradient(160deg, color-mix(in srgb, var(--color-no) 55%, black), color-mix(in srgb, var(--color-go) 22%, black));
      font: 900 2rem var(--font-display); text-decoration: none;
    }
    .od-ev-poster img { width: 100%; height: 100%; object-fit: cover; }
    .od-ev-body { display: grid; gap: 6px; min-width: 0; }
    .od-ev-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0; color: var(--color-text-muted); font-size: 13px; }
    .dot { opacity: 0.5; }
    h3 { margin: 0; overflow: hidden; font-size: 18px; letter-spacing: -0.015em; line-height: 1.2; text-overflow: ellipsis; white-space: nowrap; }
    h3 a { color: var(--color-text); text-decoration: none; }
    h3 a:hover { color: var(--color-no); }
    .od-chip {
      display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px; background: rgb(255 255 255 / 0.07);
      color: var(--color-text); font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase;
    }
    .od-chip::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .od-chip[data-state='on'] { background: color-mix(in srgb, var(--color-go) 12%, transparent); color: var(--color-go); }
    .od-chip[data-state='live'] { background: rgb(255 95 122 / 0.14); color: rgb(255 95 122); }
    .od-chip[data-state='live']::before { animation: od-blink 1.2s ease-in-out infinite; }
    .od-chip[data-state='past'] { color: var(--color-text-muted); }
    .od-chip[data-state='real'] { background: color-mix(in srgb, var(--color-maybe) 12%, transparent); color: var(--color-maybe); }
    .od-chip[data-state='real']::before { display: none; }
    @keyframes od-blink { 50% { opacity: 0.25; } }
    .od-fillline { display: flex; flex-wrap: wrap; gap: 4px 8px; margin: 0; color: var(--color-text-muted); font-size: 13px; }
    .od-fillline b { color: var(--color-text); }
    .od-ev-money { display: grid; grid-auto-flow: column; gap: 18px; text-align: right; }
    .od-ev-money dt { color: var(--color-text-muted); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }
    .od-ev-money dd { margin-top: 2px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .od-ev-actions { display: flex; gap: 6px; }
    .od-ev-actions a {
      display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; background: rgb(255 255 255 / 0.05);
      color: var(--color-text-muted); text-decoration: none; transition: background 0.15s, color 0.15s;
    }
    .od-ev-actions a:first-child { background: var(--color-no); color: rgb(20 8 31); }
    .od-ev-actions a:hover { background: rgb(255 255 255 / 0.12); color: var(--color-text); }
    .od-ev-actions a:first-child:hover { background: rgb(216 176 255); color: rgb(20 8 31); }
    .od-ev-actions svg { width: 17px; height: 17px; }
    .od-ev-actions span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .od-ev[data-state='past'] { opacity: 0.78; }
    .od-ev[data-state='past']:hover, .od-ev[data-state='past']:focus-within { opacity: 1; }
    .od-empty { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 22px; }
    .od-empty p { margin: 0; color: var(--color-text-muted); }
    .od-draft { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 18px; padding: 16px 18px; }
    .od-draft .od-ev-body { flex: 1 1 14rem; }
    .od-draft-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .od-past { margin-top: 18px; }
    .od-past summary { padding: 8px 0; cursor: pointer; list-style: none; }
    .od-past summary::-webkit-details-marker { display: none; }
    .od-past summary::after { content: '▾'; color: var(--color-text-muted); font-size: 14px; transition: transform 0.2s; }
    .od-past[open] summary::after { transform: rotate(180deg); }
    .od-past .od-list { margin-top: 8px; }
    .od-next {
      display: grid; gap: 2px; padding: 18px 20px; color: var(--color-text); text-decoration: none;
      background: linear-gradient(135deg, color-mix(in srgb, var(--color-no) 22%, transparent), rgb(255 95 168 / 0.1)), var(--color-surface);
    }
    .od-next svg { width: 22px; height: 22px; margin-bottom: 6px; color: var(--color-no); }
    .od-next b { font-size: 17px; letter-spacing: -0.01em; overflow-wrap: anywhere; }
    .od-next-in { color: var(--color-no); font-size: 14px; font-weight: 700; }
    .od-payout { display: grid; gap: 12px; padding: 20px; }
    .od-payout h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 17px; }
    .od-net { display: grid; gap: 2px; padding: 14px 16px; border-radius: 14px; background: color-mix(in srgb, var(--color-go) 7%, transparent); }
    .od-net strong { font-size: 26px; font-weight: 800; letter-spacing: -0.02em; }
    .od-payout dl { display: grid; }
    .od-payout dl div { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--color-line); font-size: 14px; }
    .od-payout dl div:last-child { border-bottom: 0; }
    .od-payout dt { color: var(--color-text-muted); }
    .od-payout dd { font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
    .od-payline { display: grid; gap: 1px; margin: 0; }
    .od-paynote { margin: 0; font-size: 11px; line-height: 1.45; }
    .od-password { padding: 14px 20px; }
    .od-password summary { min-height: var(--tap); align-content: center; font-weight: 700; cursor: pointer; }
    form { display: grid; justify-items: start; gap: var(--space-2); margin-block: var(--space-3) 6px; }
    form .field { width: 100%; }
    label { font-size: var(--text-sm); color: var(--color-text-muted); }
    .status { margin-bottom: 14px; }
    @media (max-width: 1080px) {
      .od-grid { grid-template-columns: minmax(0, 1fr); }
      .od-side { position: static; margin-top: 0; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); align-items: start; }
    }
    @media (max-width: 860px) {
      .od-ev { grid-template-columns: 72px minmax(0, 1fr); gap: 12px 14px; }
      .od-ev-poster { width: 72px; grid-row: span 2; }
      .od-ev-money { grid-column: 2; justify-content: start; text-align: left; }
      .od-ev > span { display: none; }
      .od-ev-actions { grid-column: 1 / -1; }
      .od-ev-actions a { flex: 1 1 0; grid-auto-flow: column; gap: 6px; width: auto; min-height: var(--tap); padding: 0 10px; font-size: 13px; font-weight: 600; }
      .od-ev-actions span { position: static; width: auto; height: auto; clip-path: none; white-space: normal; }
      h3 { white-space: normal; }
    }
    @media (prefers-reduced-motion: reduce) { .od-chip[data-state='live']::before { animation: none; } }
  `,
})
export class OrganizerPage {
  readonly organizer = input.required<OrganizerData>();
  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  protected readonly texts = organizerTexts();
  protected readonly panel = organizerPanelTexts();
  protected readonly min = MIN_PASSWORD;
  protected readonly max = MAX_PASSWORD;
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly upcoming = computed(() => this.organizer().events.filter((event) => !event.ended));
  protected readonly past = computed(() => this.organizer().events.filter((event) => event.ended).reverse());
  protected readonly totals = computed(() => this.organizer().events.reduce(
    (sum, { sales }) => ({
      sold: sum.sold + (sales?.sold ?? 0), held: sum.held + (sales?.held ?? 0), orders: sum.orders + (sales?.orders ?? 0),
      gross: sum.gross + (sales?.gross ?? 0), discount: sum.discount + (sales?.discount ?? 0), net: sum.net + (sales?.net ?? 0),
    }),
    { sold: 0, held: 0, orders: 0, gross: 0, discount: 0, net: 0 },
  ));
  /** Evenimentele cu încasări: pentru ele modelul demo arată când ar pleca plata. */
  protected readonly payable = computed(() => this.organizer().events.filter((event) => !event.ended && event.sales?.net).slice(0, 4));
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  /** Fixată la deschiderea paginii, ca serverul și browserul să afișeze același număr de zile. */
  private readonly today = Date.parse(new Date().toISOString().slice(0, 10));

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().panel.title} · Yey or Ney`));
  }

  protected stateOf(event: OrganizerEvent): 'live' | 'on' | 'none' | 'past' {
    if (event.ended) return 'past';
    if (Date.parse(event.startDate) <= this.today) return 'live';
    return event.sales ? 'on' : 'none';
  }

  /** Unde duce titlul: unealta care are sens acum pentru eveniment. */
  protected tool(event: OrganizerEvent): string[] {
    if (event.ended) return ['/organizator/raport', event.slug];
    return event.hasProgram ? ['/organizator/program', event.slug] : ['/evenimente', event.slug];
  }

  protected full(sales: NonNullable<OrganizerEvent['sales']>) {
    return Math.round(((sales.sold + sales.held) / Math.max(1, sales.capacity)) * 100);
  }

  protected payDay(endDate: string) {
    return new Date(Date.parse(endDate) + 7 * DAY_MS).toISOString().slice(0, 10);
  }

  protected daysTo(day: string) {
    return Math.round((Date.parse(day) - this.today) / DAY_MS);
  }

  protected async publish(draft: OrganizerData['drafts'][number]) {
    const t = this.panel().publish;
    if (!confirm(t.confirm(draft.title))) return;
    await this.change(() => this.http.post(`/api/organizer/drafts/${draft.id}/publish`, {}), t.done);
  }

  protected async unpublish(event: OrganizerData['events'][number]) {
    const t = this.panel().publish;
    if (!confirm(t.confirmUnpublish(event.title))) return;
    await this.change(() => this.http.delete(`/api/organizer/published/${event.slug}`), t.withdrawn);
  }

  /** Publicarea și retragerea au mesajele lor de eroare, apoi panoul se reîncarcă. */
  private async change(request: () => Observable<unknown>, done: string) {
    this.busy.set(true);
    this.message.set('');
    try {
      await firstValueFrom(request());
      await this.router.navigateByUrl('/organizator', { onSameUrlNavigation: 'reload' });
      this.message.set(done);
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? (error.error?.error as string | undefined) : undefined;
      this.message.set((code && this.panel().publish.errors[code]) || this.texts().failed);
    } finally {
      this.busy.set(false);
    }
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
