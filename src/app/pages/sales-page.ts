import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideClock, LucideCoins, LucideTicket, LucideUsers } from '@lucide/angular';
import type { SalesReport } from '@/domain/api';
import { I18n } from '../core/i18n';
import { organizerTexts } from '../core/organizer-texts';
import { OrganizerNav } from '../ui/organizer-nav';

const sum = <T>(items: readonly T[], pick: (item: T) => number) => items.reduce((total, item) => total + pick(item), 0);

/** Vânzările, văzute de organizator: doar totaluri, fără datele cumpărătorilor. */
@Component({
  selector: 'app-sales-page',
  imports: [LucideClock, LucideCoins, LucideTicket, LucideUsers, OrganizerNav, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let t = texts().sales;
    @if (reports(); as list) {
      <app-organizer-nav />
      @let v = view();
      <header class="card sp-hero">
        <div class="sp-sold">
          <p class="kicker">{{ t.kicker }} · {{ one()?.event?.title ?? t.all }}</p>
          <h1><strong>{{ i18n.count(v.sold) }}</strong> <span class="muted">{{ t.soldOf(i18n.count(v.capacity)) }}</span></h1>
          @if (one(); as r) {
            <p class="muted small">{{ i18n.dates(r.event.startDate, r.event.endDate) }} · {{ r.event.city }}@if (r.event.real) { · {{ texts().panel.real }}}</p>
          }
        </div>
        <dl class="sp-money">
          <div><dt>{{ t.gross }}</dt><dd>{{ i18n.money(v.gross) }}</dd></div>
          <div><dt>{{ t.net }}</dt><dd class="net">{{ i18n.money(v.net) }}</dd></div>
          @if (v.discount) { <p class="muted small">{{ t.discounts(i18n.money(v.discount)) }}</p> }
        </dl>
        <div class="sp-fill">
          <div class="sp-bar" aria-hidden="true"><i [style.width.%]="percent(v.sold)"></i><i class="held" [style.width.%]="percent(v.held)"></i></div>
          <ul class="sp-legend small">
            <li><i></i>{{ i18n.count(v.sold) }} {{ t.legendSold }}</li>
            <li><i class="held"></i>{{ i18n.count(v.held) }} {{ t.legendHeld }}</li>
            <li><i class="free"></i>{{ i18n.count(v.capacity - v.sold - v.held) }} {{ t.legendFree }}</li>
          </ul>
        </div>
      </header>
      <p class="muted small">{{ t.note }}</p>

      <ul class="kpis">
        <li class="kpi"><svg lucideTicket aria-hidden="true"></svg><strong>{{ i18n.count(v.orders) }}</strong><span>{{ t.orders }}</span></li>
        <li class="kpi"><svg lucideCoins aria-hidden="true"></svg><strong>{{ v.orders ? i18n.money(average()) : '–' }}</strong><span>{{ t.average }}</span></li>
        <li class="kpi"><svg lucideClock aria-hidden="true"></svg><strong>{{ i18n.count(v.held) }}</strong><span>{{ t.held }}</span></li>
        <li class="kpi"><svg lucideUsers aria-hidden="true"></svg><strong>{{ i18n.count(v.waiting) }}</strong><span>{{ t.waiting }}</span></li>
      </ul>

      <div class="sp-grid">
        <div class="sp-main">
          <section class="card">
            <h2>{{ t.perDay }}</h2>
            <ul class="sp-days">
              @for (day of v.days; track day.day) {
                <li><span>{{ i18n.fullDate(day.day) }}</span><span class="sp-bar" aria-hidden="true"><i [style.width.%]="(day.net / v.best) * 100"></i></span><strong>{{ i18n.money(day.net) }}</strong></li>
              } @empty { <li class="muted">{{ t.noDays }}</li> }
            </ul>
          </section>
          @if (one(); as r) {
            <section class="card">
              <h2>{{ t.types }}</h2>
              <ul class="sp-types">
                <li class="head muted small" aria-hidden="true"><span></span><span>{{ t.typeSold }}</span><span>{{ t.typeHeld }}</span><span></span><span></span></li>
                @for (type of r.types; track $index) {
                  <li>
                    <span class="name"><strong>{{ type.name[i18n.locale()] }}</strong>&ngsp;<span class="muted small">{{ i18n.money(type.price) }}</span></span>
                    <span><span class="visually-hidden">{{ t.typeSold }}: </span>{{ i18n.count(type.sold) }}</span>
                    <span><span class="visually-hidden">{{ t.typeHeld }}: </span>{{ i18n.count(type.held) }}</span>
                    <span class="sp-bar" aria-hidden="true"><i [style.width.%]="(type.sold / type.capacity) * 100"></i><i class="held" [style.width.%]="(type.held / type.capacity) * 100"></i></span>
                    <span class="muted small free">{{ i18n.count(type.available) }} {{ t.typeFree }}</span>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
        <aside class="sp-side">
          <section class="card">
            <h2>{{ t.events }}</h2>
            <ul class="sp-events">
              <li><a routerLink="/organizator/vanzari" [attr.aria-current]="one() ? null : 'true'"><strong>{{ t.all }}</strong></a></li>
              @for (r of list; track r.event.slug) {
                <li>
                  <a routerLink="/organizator/vanzari" [queryParams]="{ eveniment: r.event.slug }" [attr.aria-current]="one() === r ? 'true' : null">
                    <strong>{{ r.event.title }}</strong>
                    <span class="muted small">{{ i18n.shortDates(r.event.startDate, r.event.endDate) }} · {{ i18n.money(r.net) }}</span>
                  </a>
                </li>
              } @empty { <li class="muted">{{ t.empty }}</li> }
            </ul>
          </section>
          <section class="card">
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
    dl, dd { margin: 0; }
    .sp-hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 16px 28px; padding: 26px; }
    .sp-sold { display: grid; gap: 8px; min-width: 0; }
    h1 { font: 600 var(--text-md) / 1.3 var(--font-body, inherit); overflow-wrap: anywhere; }
    h1 strong { display: block; font: 900 clamp(48px, 7vw, 72px) / 0.95 var(--font-display); letter-spacing: -0.05em; }
    .sp-money { display: grid; gap: 6px; text-align: right; }
    .sp-money dt { color: var(--color-text-muted); font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }
    .sp-money dd { font: 800 1.5rem / 1.1 var(--font-display); white-space: nowrap; }
    .sp-money .net { color: var(--color-go); font-size: 2rem; }
    .sp-fill { grid-column: 1 / -1; display: grid; gap: 10px; }
    .sp-bar { display: flex; height: 12px; overflow: hidden; background: var(--color-line-strong); border-radius: var(--radius-pill); }
    .sp-bar i { background: var(--color-go); }
    .sp-bar .held, .sp-legend .held { background: var(--color-maybe); }
    .sp-legend { display: flex; flex-wrap: wrap; gap: 6px 18px; color: var(--color-text-soft); }
    .sp-legend li { display: flex; align-items: center; gap: 6px; }
    .sp-legend i { width: 10px; height: 10px; border-radius: 3px; background: var(--color-go); }
    .sp-legend .free { background: var(--color-line-strong); }
    .sp-grid { display: grid; grid-template-columns: minmax(0, 1fr) 380px; align-items: start; gap: 18px; }
    .sp-main, .sp-side { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
    .sp-days { display: grid; gap: 10px; }
    .sp-days li { display: grid; grid-template-columns: 110px minmax(0, 1fr) auto; align-items: center; gap: 12px; font-size: var(--text-sm); }
    .sp-days .sp-bar, .sp-types .sp-bar { height: 8px; }
    .sp-types li { display: grid; grid-template-columns: minmax(0, 1fr) 72px 72px 150px 110px; align-items: center; gap: 12px; padding-block: 12px; border-top: 1px solid var(--color-line); font-variant-numeric: tabular-nums; }
    .sp-types .head { padding-block: 0 8px; border: 0; }
    .sp-types .name { overflow-wrap: anywhere; }
    .sp-types .free { text-align: right; }
    .sp-events { display: grid; gap: 4px; max-height: 30rem; overflow-y: auto; }
    .sp-events a { display: grid; gap: 2px; min-height: var(--tap); align-content: center; padding: 8px 12px; border-radius: 12px; overflow-wrap: anywhere; text-decoration: none; }
    .sp-events a:hover { background: var(--color-surface-raised); }
    .sp-events a[aria-current] { background: color-mix(in srgb, var(--color-no) 18%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-no) 50%, transparent); }
    .sp-codes { display: grid; gap: 8px; }
    code { padding: 2px 8px; background: var(--color-surface-active); border-radius: 8px; font-weight: 700; }
    @media (max-width: 860px) {
      .sp-hero, .sp-grid { grid-template-columns: minmax(0, 1fr); }
      .sp-hero { padding: 20px; }
      .sp-money { text-align: left; }
      .sp-days li { grid-template-columns: minmax(0, 1fr) auto; }
      .sp-days .sp-bar { grid-area: 2 / 1 / 3 / -1; }
      .sp-types li { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .sp-types .head { display: none; }
      .sp-types .name, .sp-types .sp-bar { grid-column: 1 / -1; }
      .sp-types .visually-hidden { position: static; width: auto; height: auto; clip: auto; clip-path: none; white-space: normal; color: var(--color-text-muted); }
    }
  `,
})
export class SalesPage {
  readonly reports = input.required<SalesReport[] | null>();
  /** Evenimentul ales din listă; fără el, pagina arată totalul. */
  readonly eveniment = input<string>();
  protected readonly i18n = inject(I18n);
  protected readonly texts = organizerTexts();
  protected readonly one = computed(() => (this.reports() ?? []).find((report) => report.event.slug === this.eveniment()));

  protected readonly view = computed(() => {
    const one = this.one();
    const reports = one ? [one] : (this.reports() ?? []);
    const types = reports.flatMap((report) => report.types);
    const byDay = new Map<string, number>();
    for (const { day, net } of reports.flatMap((report) => report.days)) byDay.set(day, (byDay.get(day) ?? 0) + net);
    const days = [...byDay].map(([day, net]) => ({ day, net })).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 14);
    return {
      sold: sum(types, (type) => type.sold), held: sum(types, (type) => type.held), capacity: sum(types, (type) => type.capacity),
      gross: sum(reports, (r) => r.gross), net: sum(reports, (r) => r.net), discount: sum(reports, (r) => r.discount),
      orders: sum(reports, (r) => r.orders), waiting: sum(reports, (r) => r.waiting),
      days, best: Math.max(1, ...days.map((day) => day.net)),
      promos: reports.flatMap((report) => report.promos),
    };
  });
  protected readonly average = computed(() => Math.round(this.view().net / Math.max(1, this.view().orders)));

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().tickets.sales} · Yey or Ney`));
  }

  protected percent(count: number) {
    return (count / Math.max(1, this.view().capacity)) * 100;
  }
}
