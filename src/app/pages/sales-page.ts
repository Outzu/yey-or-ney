import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { SalesReport } from '@/domain/api';
import { I18n } from '../core/i18n';
import { shopTexts } from '../core/shop-texts';

/** Vânzările, văzute de organizator: doar totaluri, fără datele cumpărătorilor. */
@Component({
  selector: 'app-sales-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().sales;
    <h1>{{ i18n.t().tickets.sales }}</h1>
    @if (reports(); as list) {
      <p class="muted">{{ t.note }}</p>
      <dl class="stats panel">
        <div><dt>{{ t.net }}</dt><dd>{{ i18n.money(sum().net) }}</dd></div>
        <div><dt>{{ t.sold }}</dt><dd>{{ sum().sold }}</dd></div>
        <div><dt>{{ t.orders }}</dt><dd>{{ sum().orders }}</dd></div>
      </dl>
      @for (r of list; track r.event.slug) {
        <section class="panel">
          <h2><a [routerLink]="['/evenimente', r.event.slug]">{{ r.event.title }}</a></h2>
          <p class="muted small">{{ i18n.dates(r.event.startDate, r.event.endDate) }} · {{ r.event.city }}</p>
          <div class="scroll" tabindex="0" role="region" [attr.aria-label]="r.event.title">
            <table>
              <thead><tr><th scope="col">{{ t.ticket }}</th><th scope="col">{{ t.price }}</th><th scope="col">{{ t.sold }}</th><th scope="col">{{ t.held }}</th><th scope="col">{{ t.available }}</th></tr></thead>
              <tbody>
                @for (type of r.types; track $index) {
                  <tr>
                    <th scope="row">{{ type.name[i18n.locale()] }} <span class="bar" aria-hidden="true"><i [style.width.%]="(type.sold / type.capacity) * 100"></i></span></th>
                    <td>{{ i18n.money(type.price) }}</td><td>{{ type.sold }} / {{ type.capacity }}</td><td>{{ type.held }}</td><td>{{ type.available }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p>{{ t.net }}: <strong>{{ i18n.money(r.net) }}</strong>&ngsp;<span class="muted">({{ t.before(i18n.money(r.gross), i18n.money(r.discount)) }})</span></p>
          <ul class="small muted">
            @for (day of r.days; track day.day) { <li>{{ i18n.fullDate(day.day) }}: {{ i18n.money(day.net) }}</li> }
            @for (promo of r.promos; track promo.code) { <li>{{ t.promo(promo.code, promo.used, promo.maxUses) }}</li> }
            @if (r.waiting > 0) { <li>{{ t.waiting(r.waiting) }}</li> }
          </ul>
        </section>
      }
    } @else {
      <p>{{ t.signIn }} <a routerLink="/cont">{{ i18n.t().nav.signIn }}</a></p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    .panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
    .stats { display: flex; flex-wrap: wrap; gap: var(--space-4) var(--space-7); }
    dt { font-size: var(--text-xs); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text-muted); }
    dd { margin: 0; font: 800 1.875rem/1.3 var(--font-display); letter-spacing: -0.03em; }
    .scroll { overflow-x: auto; }
    table { width: 100%; min-width: 34rem; border-collapse: collapse; font-size: var(--text-sm); font-variant-numeric: tabular-nums; }
    th, td { padding: 10px 12px 10px 0; text-align: right; border-bottom: 1px solid var(--color-line); }
    th:first-child { width: 40%; text-align: left; }
    thead th { color: var(--color-text-muted); font-weight: 600; }
    .bar { display: block; height: 6px; margin-top: 6px; overflow: hidden; background: var(--color-line); border-radius: var(--radius-pill); }
    .bar i { display: block; height: 100%; background: var(--color-go); }
    ul { display: grid; gap: var(--space-1); }
  `,
})
export class SalesPage {
  readonly reports = input.required<SalesReport[] | null>();
  protected readonly i18n = inject(I18n);
  protected readonly texts = shopTexts();

  protected readonly sum = computed(() => {
    const reports = this.reports() ?? [];
    return {
      net: reports.reduce((total, r) => total + r.net, 0),
      orders: reports.reduce((total, r) => total + r.orders, 0),
      sold: reports.reduce((total, r) => total + r.types.reduce((sold, type) => sold + type.sold, 0), 0),
    };
  });

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().tickets.sales} · Yey or Ney`));
  }
}
