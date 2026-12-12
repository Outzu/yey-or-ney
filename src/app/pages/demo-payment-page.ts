import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { OrderData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { shopTexts } from '../core/shop-texts';
import { NotFound } from './not-found';

/** Plata fictivă. Nu are câmpuri de card, ca nimeni să nu scrie aici date adevărate. */
@Component({
  selector: 'app-demo-payment-page',
  imports: [NotFound],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().demoPayment;
    @if (order(); as o) {
      <section class="panel">
        <span class="badge">{{ t.badge }}</span>
        <h1>{{ t.title }}</h1>
        <p>{{ t.note }}</p>
        <p class="total">{{ i18n.money(o.total) }}</p>
        <button class="button primary" type="button" [disabled]="busy()" (click)="finish(true)">{{ t.approve }}</button>
        <button class="button" type="button" [disabled]="busy()" (click)="finish(false)">{{ t.refuse }}</button>
      </section>
    } @else {
      <app-not-found />
    }
  `,
  styles: `
    section { display: grid; gap: var(--space-4); max-width: 28rem; margin-inline: auto; border-color: var(--color-maybe); }
    .badge { color: var(--color-maybe); border-color: var(--color-maybe); }
    .total { font: 800 2rem/1.2 var(--font-display); }
  `,
})
export class DemoPaymentPage {
  readonly order = input.required<OrderData | null>();
  protected readonly i18n = inject(I18n);
  protected readonly texts = shopTexts();
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().demoPayment.title} · Yey or Ney`));
  }

  protected async finish(approved: boolean) {
    const { id } = this.order()!;
    this.busy.set(true);
    try {
      await firstValueFrom(this.http.post(`/api/orders/${id}/demo-payment`, { approved }));
    } catch {
      // Pagina comenzii arată starea reală: expirată sau deja plătită.
    }
    await this.router.navigate(['/comanda', id]);
  }
}
