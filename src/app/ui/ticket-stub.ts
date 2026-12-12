import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { OrderData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { shopTexts } from '../core/shop-texts';

/** Un bilet cumpărat, cu codul QR pe fond alb, ca să poată fi scanat de pe ecran. */
@Component({
  selector: 'app-ticket-stub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ticket-shadow' },
  template: `
    @let o = order();
    @let ticket = o.tickets[index()]!;
    <article class="ticket cardboard" [style.--photo]="photo()">
      <svg role="img" [attr.aria-label]="texts().order.qr(index() + 1)" [attr.viewBox]="'-3 -3 ' + (ticket.qr.size + 6) + ' ' + (ticket.qr.size + 6)" shape-rendering="crispEdges">
        <path [attr.d]="ticket.qr.path" />
      </svg>
      <div>
        <p class="kicker">{{ ticket.name[i18n.locale()] }}</p>
        <h3>{{ o.event.title }}</h3>
        <p>{{ i18n.dates(o.event.startDate, o.event.endDate) }}</p>
        <p class="muted">{{ o.event.venue }}, {{ o.event.city }}</p>
        <p class="demo">{{ texts().shop.demoTicket }}</p>
        <code>{{ ticket.code }}</code>
      </div>
    </article>
  `,
  styles: `
    :host { display: block; }
    article { display: grid; grid-template-columns: 9.5rem minmax(0, 1fr); align-items: center; gap: var(--space-5); padding: var(--space-5); }
    svg { width: 100%; background: var(--color-google); border-radius: var(--radius-sm); }
    div { display: grid; gap: var(--space-1); font-size: var(--text-sm); }
    .kicker { font-size: var(--text-xs); font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: color-mix(in srgb, var(--color-go) 42%, #17110a); }
    h3 { font-size: var(--text-lg); }
    .demo { color: #8a3d00; font-weight: 700; }
    code { color: var(--ink-soft); font-size: var(--text-xs); overflow-wrap: anywhere; }
    @media (max-width: 480px) { article { grid-template-columns: minmax(0, 1fr); } svg { max-width: 14rem; justify-self: center; } }
  `,
})
export class TicketStub {
  readonly order = input.required<OrderData>();
  readonly index = input.required<number>();
  protected readonly photo = computed(() => { const src = this.order().event.photo; return src ? `url("${src}")` : null; });
  protected readonly i18n = inject(I18n);
  protected readonly texts = shopTexts();
}
