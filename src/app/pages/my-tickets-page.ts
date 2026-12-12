import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { OrderData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { shopTexts } from '../core/shop-texts';
import { SignInPanel } from '../ui/sign-in-panel';
import { TicketStub } from '../ui/ticket-stub';

@Component({
  selector: 'app-my-tickets-page',
  imports: [RouterLink, SignInPanel, TicketStub],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().myTickets;
    <h1>{{ i18n.t().tickets.mine }}</h1>
    @for (order of orders(); track order.id) {
      @for (ticket of order.tickets; track ticket.code; let i = $index) { <app-ticket-stub [order]="order" [index]="i" /> }
    } @empty {
      @if (orders()) {
        <section class="panel">
          <p>{{ t.none }}</p>
          <a class="button primary" routerLink="/evenimente">{{ i18n.t().profile.findEvents }}</a>
        </section>
      } @else {
        <app-sign-in-panel>{{ t.signIn }}</app-sign-in-panel>
      }
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); max-width: 42rem; margin-inline: auto; }
    .panel { display: grid; justify-items: start; gap: var(--space-4); }
  `,
})
export class MyTicketsPage {
  readonly orders = input.required<OrderData[] | null>();
  protected readonly i18n = inject(I18n);
  protected readonly texts = shopTexts();

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().tickets.mine} · Yey or Ney`));
  }
}
