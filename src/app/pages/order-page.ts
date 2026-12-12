import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideClock } from '@lucide/angular';
import { type Observable, firstValueFrom } from 'rxjs';
import type { OrderData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { shopTexts } from '../core/shop-texts';
import { TicketStub } from '../ui/ticket-stub';
import { NotFound } from './not-found';

/** Comanda: rezervarea cu cronometru, datele de contact și plata, apoi biletele. */
@Component({
  selector: 'app-order-page',
  imports: [LucideClock, NotFound, RouterLink, TicketStub],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './order-page.css',
  templateUrl: './order-page.html',
})
export class OrderPage {
  readonly order = input.required<OrderData | null>();

  protected readonly i18n = inject(I18n);
  protected readonly texts = shopTexts();
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly promoError = signal('');

  /** Secunde rămase; serverul decide, ceasul de aici doar arată. */
  private readonly deadline = computed(() => Date.now() + (this.order()?.remaining ?? 0));
  protected readonly left = linkedSignal(() => Math.ceil((this.order()?.remaining ?? 0) / 1000));
  protected readonly clock = computed(
    () => `${Math.floor(this.left() / 60)}:${String(this.left() % 60).padStart(2, '0')}`,
  );

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().order.title} · Yey or Ney`));
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const timer = setInterval(
        () => this.left.set(Math.max(0, Math.ceil((this.deadline() - Date.now()) / 1000))),
        1000,
      );
      destroy.onDestroy(() => clearInterval(timer));
    });
  }

  protected async applyPromo(code: string) {
    this.promoError.set('');
    await this.run(() => this.http.post(`${this.url()}/promo`, { code }), this.promoError);
  }

  protected async pay(form: HTMLFormElement) {
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? '');
    const paid = await this.run(
      () =>
        this.http.post<{ url: string }>(`${this.url()}/pay`, {
          contact: { name: text('name'), email: text('email'), phone: text('phone') },
          terms: data.has('terms'),
          news: data.has('news'),
          method: text('method'),
        }),
      this.error,
      false,
    );
    if (!paid) return;
    if (paid.url.startsWith('/')) await this.router.navigateByUrl(paid.url);
    else this.document.location.href = paid.url;
  }

  protected cancel() {
    return this.run(() => this.http.delete(this.url()), this.error);
  }

  private url() {
    return `/api/orders/${this.order()!.id}`;
  }

  private async run<T>(
    request: () => Observable<T>,
    error: { set(value: string): void },
    reload = true,
  ): Promise<T | undefined> {
    this.busy.set(true);
    error.set('');
    try {
      const value = await firstValueFrom(request());
      if (reload) await this.reload();
      return value;
    } catch (failure) {
      const code = (failure as { error?: { code?: string } }).error?.code ?? 'failed';
      if (code === 'expired' || code === 'payment-open') await this.reload();
      error.set(code);
      return undefined;
    } finally {
      this.busy.set(false);
    }
  }

  private reload() {
    return this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }
}
