import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideCheck, LucideHourglass, LucideTicket, LucideUsers } from '@lucide/angular';
import type { SalesReport } from '@/domain/api';
import type { OrganizerData } from '@/domain/organizer';
import { I18n } from '../core/i18n';
import { organizerPanelTexts } from '../core/organizer-panel-texts';
import { organizerTexts } from '../core/organizer-texts';
import { type NavEvent, OrganizerNav } from '../ui/organizer-nav';

const DAY_MS = 24 * 60 * 60 * 1000;
const sum = <T>(items: readonly T[], pick: (item: T) => number) => items.reduce((total, item) => total + pick(item), 0);

/** Vânzările, văzute de organizator: doar totaluri, fără datele cumpărătorilor. */
@Component({
  selector: 'app-sales-page',
  imports: [LucideCheck, LucideHourglass, LucideTicket, LucideUsers, OrganizerNav, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let t = texts().sales;
    @let p = panel().sales;
    @if (reports(); as list) {
      @let v = view();
      @let r = one();
      <app-organizer-nav [event]="navEvent()" />
      <header class="sp-head">
        <div>
          <h1>{{ p.title }}</h1>
          <div class="sp-status">
            @if (r) {
              <span class="sp-pill" [attr.data-off]="ended() ? '' : null"><i aria-hidden="true"></i>{{ ended() ? p.closed : p.open }}</span>
              <span class="muted small">{{ r.event.title }} · {{ i18n.shortDates(r.event.startDate, r.event.endDate) }} · {{ r.event.city }}</span>
            } @else {
              <span class="muted small">{{ p.allEvents }}</span>
            }
          </div>
        </div>
        <div class="sp-tools">
          <span class="muted small">{{ p.totalsOnly }}</span>
          @if (r?.event?.real) { <span class="od-real">{{ panel().panel.real }}</span> }
        </div>
      </header>

      <div class="sp-grid">
        <div class="sp-main">
          <section class="od-card sp-card sp-hero">
            <div class="sp-sold"><span class="sp-label">{{ p.sold }}</span><strong>{{ i18n.count(v.sold) }}</strong><span class="muted">{{ p.ofSeats(i18n.count(v.capacity)) }}</span></div>
            <div class="sp-money">
              <div><span class="sp-label">{{ p.gross }}</span><strong>{{ i18n.money(v.gross) }}</strong></div>
              <div><span class="sp-label">{{ p.net }}</span><strong class="go-text">{{ i18n.money(v.net) }}</strong></div>
            </div>
            <div class="od-fill sp-bar" role="img" [attr.aria-label]="panel().panel.full(v.full)">
              <span class="paid" [style.width.%]="percent(v.sold)"></span><span class="held" [style.width.%]="percent(v.held)"></span>
            </div>
            <div class="sp-legend">
              <b>{{ panel().panel.full(v.full) }}</b>
              <span><i class="paid"></i> {{ p.lSold }} {{ i18n.count(v.sold) }}</span>
              <span><i class="held"></i> {{ p.lHeld }} {{ i18n.count(v.held) }}</span>
              <span><i></i> {{ p.lFree }} {{ i18n.count(v.free) }}</span>
            </div>
          </section>

          <section class="od-kpis">
            <div class="od-card od-kpi maybe"><svg lucideHourglass aria-hidden="true"></svg><span>{{ p.kHeld }}</span><strong>{{ i18n.count(v.held) }}</strong><small>{{ p.kHeldNote }}</small></div>
            <div class="od-card od-kpi"><svg lucideUsers aria-hidden="true"></svg><span>{{ p.kWaiting }}</span><strong>{{ i18n.count(v.waiting) }}</strong><small>{{ p.kWaitingNote }}</small></div>
            <div class="od-card od-kpi"><svg lucideTicket aria-hidden="true"></svg><span>{{ p.kOrders }}</span><strong>{{ i18n.count(v.orders) }}</strong><small>{{ v.orders ? p.kOrdersNote(i18n.money(average())) : '–' }}</small></div>
            <div class="od-card od-kpi" [class.go]="v.balanced" [class.bad]="!v.balanced"><svg lucideCheck aria-hidden="true"></svg><span>{{ p.kCheck }}</span><strong>{{ v.balanced ? p.ok : p.bad }}</strong><small>{{ p.checkNote }}</small></div>
          </section>

          <section class="od-card sp-card">
            <h2>{{ p.perDay }}</h2>
            <div class="sp-days">
              @for (day of v.days; track day.day) {
                <div class="sp-day"><span class="sp-dayname">{{ i18n.fullDate(day.day) }}</span><span class="sp-daybar"><span [style.width.%]="(day.net / v.best) * 100"></span></span><span class="sp-daynum"><b>{{ i18n.money(day.net) }}</b></span></div>
              } @empty { <p class="muted small">{{ t.noDays }}</p> }
            </div>
          </section>

          @if (r) {
            <section class="od-card sp-card">
              <h2>{{ p.types }}</h2>
              <div class="sp-types">
                @for (type of r.types; track $index) {
                  <div class="sp-type">
                    <div class="sp-typename"><b>{{ type.name[i18n.locale()] }}</b><span class="muted small">{{ i18n.money(type.price) }}</span></div>
                    <div class="sp-typecount"><b>{{ i18n.count(type.sold) }}</b><span class="muted small">{{ p.typeSold }}</span></div>
                    <div class="sp-typecount"><b>{{ i18n.count(type.held) }}</b><span class="muted small">{{ p.typeHeld }}</span></div>
                    <div class="sp-typecap"><span class="sp-daybar"><span [style.width.%]="(type.sold / type.capacity) * 100"></span></span><span class="muted small">{{ p.ofCap(i18n.count(type.sold), i18n.count(type.capacity)) }}</span></div>
                    <b class="sp-typegross">{{ i18n.money(type.sold * type.price) }}</b>
                  </div>
                }
              </div>
            </section>
          }

          <section class="od-card sp-card">
            <h2>{{ p.payouts }} <span class="demotag">DEMO</span></h2>
            <p class="muted small">{{ panel().panel.payoutNote }}</p>
            <table class="sp-payout">
              <tbody>
                <tr><th scope="row">{{ p.gross }}</th><td class="num">{{ i18n.money(v.gross) }}</td><td class="muted small">{{ panel().panel.paidOrders(v.orders) }}</td></tr>
                <tr><th scope="row">− {{ p.minusDiscounts }}</th><td class="num">{{ i18n.money(v.discount) }}</td><td></td></tr>
                <tr class="netrow"><th scope="row">= {{ p.equalsNet }}</th><td class="num go-text">{{ i18n.money(v.net) }}</td><td class="muted small">{{ p.netNote }}</td></tr>
                <tr><th scope="row">{{ p.connect }}</th><td colspan="2">{{ panel().panel.connectValue }}</td></tr>
                @if (r && !ended()) {
                  <tr><th scope="row">{{ p.payout }}</th><td colspan="2">{{ panel().panel.payline(i18n.fullDate(payDay(r.event.endDate))) }}</td></tr>
                }
              </tbody>
            </table>
          </section>
          <p class="muted small">{{ t.note }}</p>
        </div>

        <aside class="sp-side">
          <section class="od-card sp-card">
            <h2>{{ t.events }}</h2>
            <ul class="sp-events">
              <li><a routerLink="/organizator/vanzari" [attr.aria-current]="r ? null : 'true'"><strong>{{ t.all }}</strong></a></li>
              @for (item of list; track item.event.slug) {
                <li>
                  <a routerLink="/organizator/vanzari" [queryParams]="{ eveniment: item.event.slug }" [attr.aria-current]="r === item ? 'true' : null">
                    <strong>{{ item.event.title }}</strong>
                    <span class="muted small">{{ i18n.shortDates(item.event.startDate, item.event.endDate) }} · {{ i18n.money(item.net) }}</span>
                  </a>
                </li>
              } @empty { <li class="muted">{{ t.empty }}</li> }
            </ul>
          </section>
          <section class="od-card sp-card">
            <h2>{{ t.codes }}</h2>
            <ul class="sp-codes">
              @for (promo of v.promos; track $index) {
                <li><code>{{ promo.code }}</code> <span class="muted small">{{ t.used(promo.used, promo.maxUses) }}</span></li>
              } @empty { <li class="muted small">{{ t.noCodes }}</li> }
            </ul>
          </section>
        </aside>
      </div>
    } @else {
      <h1>{{ i18n.t().tickets.sales }}</h1>
      <p>{{ t.denied }} <a routerLink="/cont">{{ i18n.t().nav.signIn }}</a></p>
    }
  `,
  styles: `
    :host { gap: 0; }
    app-organizer-nav { margin-bottom: 18px; }
    .sp-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; margin: 8px 0 22px; }
    .sp-head > div:first-child { min-width: 0; }
    h1 { margin: 0 0 8px; font: 900 clamp(28px, 4vw, 40px) / 1.05 var(--font-display); letter-spacing: -0.03em; }
    .sp-status { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; overflow-wrap: anywhere; }
    .sp-pill { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; background: color-mix(in srgb, var(--color-go) 12%, transparent); color: var(--color-go); font-size: 13px; font-weight: 700; }
    .sp-pill i { width: 8px; height: 8px; border-radius: 50%; background: currentColor; animation: sp-pulse 1.8s ease infinite; }
    .sp-pill[data-off] { background: rgb(255 255 255 / 0.07); color: var(--color-text); }
    .sp-pill[data-off] i { animation: none; }
    @keyframes sp-pulse { 0% { box-shadow: 0 0 0 0 currentColor; } 70%, 100% { box-shadow: 0 0 0 7px transparent; } }
    .sp-tools { display: grid; justify-items: end; gap: 8px; }
    .od-real { padding: 3px 9px; border-radius: 999px; background: color-mix(in srgb, var(--color-maybe) 12%, transparent); color: var(--color-maybe); font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
    .sp-grid { display: grid; grid-template-columns: minmax(0, 1fr) 380px; align-items: start; gap: 26px; }
    .sp-main { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; min-width: 0; }
    .sp-side { position: sticky; top: 92px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .sp-card { padding: 20px 22px; }
    .sp-card h2 { margin: 0 0 14px; font-size: 17px; letter-spacing: -0.01em; }
    .sp-hero {
      display: grid; grid-template-columns: 1fr auto; gap: 18px 24px; padding: 24px 26px;
      background: radial-gradient(120% 140% at 0 0, color-mix(in srgb, var(--color-go) 10%, transparent), transparent 55%), var(--color-surface);
    }
    .sp-label { display: block; color: var(--color-text-muted); font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .sp-sold strong { display: block; margin: 6px 0 4px; font: 800 clamp(48px, 7vw, 72px) / 1 var(--font-display); letter-spacing: -0.05em; }
    .sp-money { display: grid; align-content: start; gap: 14px; text-align: right; }
    .sp-money strong { display: block; margin-top: 2px; font-size: 24px; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .sp-hero .sp-bar { grid-column: 1 / -1; height: 12px; margin: 0; }
    .sp-legend { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; margin-top: -6px; color: var(--color-text-muted); font-size: 13px; }
    .sp-legend b { color: var(--color-text); }
    .sp-legend i { display: inline-block; width: 9px; height: 9px; margin-right: 4px; border-radius: 3px; background: rgb(255 255 255 / 0.15); }
    .sp-legend i.paid { background: var(--color-go); }
    .sp-legend i.held { background: var(--color-maybe); }
    .od-kpi strong { font-size: 26px; letter-spacing: -0.02em; }
    .sp-days { display: grid; gap: 10px; }
    .sp-day { display: grid; grid-template-columns: 110px minmax(0, 1fr) auto; align-items: center; gap: 14px; font-size: 14px; }
    .sp-dayname { font-weight: 600; }
    .sp-daybar { display: block; height: 8px; overflow: hidden; background: rgb(255 255 255 / 0.07); border-radius: 99px; }
    .sp-daybar span { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--color-go), #8ef5b2); }
    .sp-daynum { color: var(--color-text-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .sp-daynum b { color: var(--color-text); }
    .sp-types { display: grid; }
    .sp-type { display: grid; grid-template-columns: minmax(0, 1fr) 72px 72px 150px 110px; align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid var(--color-line); }
    .sp-type:first-child { padding-top: 0; border-top: 0; }
    .sp-typename { display: grid; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
    .sp-typecount { display: grid; line-height: 1.2; text-align: right; }
    .sp-typecount b { font-size: 18px; font-variant-numeric: tabular-nums; }
    .sp-typecap { display: grid; gap: 4px; }
    .sp-typecap .sp-daybar span { background: linear-gradient(90deg, var(--color-no), #e3c6ff); }
    .sp-typegross { font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
    .sp-payout { width: 100%; margin-top: 12px; border-collapse: collapse; font-size: 14px; }
    .sp-payout th, .sp-payout td { padding: 9px 12px 9px 0; border-top: 1px solid var(--color-line); text-align: left; vertical-align: top; }
    .sp-payout th { color: var(--color-text-muted); font-weight: 500; }
    .sp-payout .num { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .sp-payout .netrow th { color: var(--color-text); font-weight: 700; }
    .sp-events { display: grid; gap: 4px; max-height: 30rem; overflow-y: auto; }
    .sp-events a { display: grid; gap: 2px; min-height: var(--tap); align-content: center; padding: 8px 12px; border-radius: 12px; overflow-wrap: anywhere; text-decoration: none; }
    .sp-events a:hover { background: rgb(255 255 255 / 0.05); }
    .sp-events a[aria-current] { background: color-mix(in srgb, var(--color-no) 10%, transparent); box-shadow: inset 0 0 0 1.5px var(--color-no); }
    .sp-codes { display: grid; gap: 8px; }
    code { padding: 2px 8px; background: var(--color-surface-active); border-radius: 8px; font-weight: 700; }
    @media (max-width: 1080px) {
      .sp-grid { grid-template-columns: minmax(0, 1fr); }
      .sp-side { position: static; }
    }
    @media (max-width: 860px) {
      .sp-type { grid-template-columns: minmax(0, 1fr) 60px 60px; }
      .sp-typecap { grid-column: 1 / 3; }
      .sp-typegross { grid-column: 3; }
      .sp-tools { justify-items: start; }
      .sp-payout, .sp-payout tbody, .sp-payout tr, .sp-payout th, .sp-payout td { display: block; }
      .sp-payout tr { padding: 9px 0; border-top: 1px solid var(--color-line); }
      .sp-payout th, .sp-payout td { padding: 0; border: 0; }
      .sp-payout td:empty { display: none; }
    }
    @media (max-width: 520px) {
      .sp-hero { grid-template-columns: minmax(0, 1fr); padding: 20px; }
      .sp-money { grid-auto-flow: column; justify-content: start; gap: 24px; text-align: left; }
      .sp-money strong { font-size: 20px; }
      .sp-day { grid-template-columns: 84px minmax(0, 1fr); }
      .sp-daynum { grid-column: 2; }
    }
    @media (prefers-reduced-motion: reduce) { .sp-pill i { animation: none; } }
  `,
})
export class SalesPage {
  readonly reports = input.required<SalesReport[] | null>();
  /** Evenimentul ales din listă; fără el, pagina arată totalul. */
  readonly eveniment = input<string>();
  /** Panoul, ca bara evenimentului să știe ce pagini are; lipsește doar dacă cererea lui a căzut. */
  readonly organizer = input<OrganizerData | null>();
  protected readonly i18n = inject(I18n);
  protected readonly texts = organizerTexts();
  protected readonly panel = organizerPanelTexts();
  private readonly today = new Date().toISOString().slice(0, 10);
  protected readonly one = computed(() => (this.reports() ?? []).find((report) => report.event.slug === this.eveniment()));

  protected readonly view = computed(() => {
    const one = this.one();
    const reports = one ? [one] : (this.reports() ?? []);
    const types = reports.flatMap((report) => report.types);
    const byDay = new Map<string, number>();
    for (const { day, net } of reports.flatMap((report) => report.days)) byDay.set(day, (byDay.get(day) ?? 0) + net);
    const days = [...byDay].map(([day, net]) => ({ day, net })).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 14);
    const sold = sum(types, (type) => type.sold);
    const held = sum(types, (type) => type.held);
    const capacity = sum(types, (type) => type.capacity);
    return {
      free: sum(types, (type) => type.available), full: Math.round(((sold + held) / Math.max(1, capacity)) * 100),
      balanced: types.every((type) => type.sold + type.held + type.available === type.capacity),
      sold: sum(types, (type) => type.sold), held: sum(types, (type) => type.held), capacity: sum(types, (type) => type.capacity),
      gross: sum(reports, (r) => r.gross), net: sum(reports, (r) => r.net), discount: sum(reports, (r) => r.discount),
      orders: sum(reports, (r) => r.orders), waiting: sum(reports, (r) => r.waiting),
      days, best: Math.max(1, ...days.map((day) => day.net)),
      promos: reports.flatMap((report) => report.promos),
    };
  });
  protected readonly ended = computed(() => (this.one()?.event.endDate ?? '9') < this.today);
  protected readonly navEvent = computed<NavEvent | undefined>(() => {
    const event = this.one()?.event;
    const known = this.organizer()?.events.find(({ slug }) => slug === event?.slug);
    return event && { slug: event.slug, title: event.title, hasProgram: known?.hasProgram, ended: known?.ended ?? this.ended(), sales: true };
  });
  protected readonly average = computed(() => Math.round(this.view().net / Math.max(1, this.view().orders)));

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().tickets.sales} · Yey or Ney`));
  }

  protected payDay(endDate: string) {
    return new Date(Date.parse(endDate) + 7 * DAY_MS).toISOString().slice(0, 10);
  }

  protected percent(count: number) {
    return (count / Math.max(1, this.view().capacity)) * 100;
  }
}
