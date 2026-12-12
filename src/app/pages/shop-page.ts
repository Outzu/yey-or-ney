import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { LucideArrowLeft, LucideMinus, LucidePlus, LucideTicket, LucideUsers, LucideX } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { SaleData } from '@/domain/api';
import type { Admission } from '@/domain/sales';
import { I18n } from '../core/i18n';
import { shopTexts } from '../core/shop-texts';
import { NotFound } from './not-found';

const ASK_EVERY = 2500;

/** Alegerea biletelor, după sala de așteptare acolo unde există. */
@Component({
  selector: 'app-shop-page',
  imports: [LucideArrowLeft, LucideMinus, LucidePlus, LucideTicket, LucideUsers, LucideX, NotFound, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shop-page.css',
  template: `
    @let t = texts().shop;
    @if (sale(); as s) {
      <a class="back" [routerLink]="['/evenimente', s.event.slug]"><svg lucideArrowLeft [size]="16" aria-hidden="true"></svg> {{ t.back }}</a>
      <h1>{{ t.heading(s.event.title) }}</h1>
      <p class="muted">{{ i18n.dates(s.event.startDate, s.event.endDate) }} · {{ s.event.venue }}, {{ s.event.city }} · {{ prices() }}</p>

      @if (waiting(); as queue) {
        <section class="panel queue" role="status">
          <svg lucideUsers [size]="32" aria-hidden="true"></svg>
          <h2>{{ t.waitingTitle }}</h2>
          <p class="ahead">{{ queue.ahead }}</p>
          <p>{{ t.ahead(queue.ahead) }}</p>
          <p class="muted small">{{ t.waitingNote }}</p>
        </section>
      } @else {
        <section class="panel box">
          <p class="on-sale">{{ t.onSale }}</p>
          <div class="layout">
            <ul class="types">
              @for (type of s.types; track type.id) {
                <li>
                  <div class="type cardboard" [style.--photo]="photo()">
                    <div class="body">
                      <p class="kicker">{{ t.entry }}</p>
                      <h2>{{ type.name[i18n.locale()] }}</h2>
                      @if (type.details) { <small>{{ type.details }}</small> }
                      <small [class.few]="type.available > 0 && type.available <= 10">{{ t.left(type.available) }}</small>
                    </div>
                    <div class="stub">
                      <span class="price">{{ type.price ? i18n.money(type.price) : t.free }}</span>
                      <button class="add" type="button" [attr.aria-label]="t.addType(type.name[i18n.locale()])" [disabled]="full(type)" (click)="add(type.id, 1)"><svg lucidePlus [size]="15" aria-hidden="true"></svg> {{ t.add }}</button>
                      <i class="barcode" aria-hidden="true"></i>
                    </div>
                  </div>
                </li>
              }
            </ul>
            <aside>
              <div class="cart">
                <div class="cart-head">
                  <svg lucideTicket [size]="18" aria-hidden="true"></svg>
                  <h2>{{ t.yours }}</h2>
                  <span>{{ t.max(quantity(), s.maxTickets) }}</span>
                </div>
                @for (type of s.types; track type.id) {
                  @if (count(type.id); as count) {
                    <div class="line">
                      <strong>{{ type.name[i18n.locale()] }}</strong>
                      <b>{{ i18n.money(type.price * count) }}</b>
                      <div class="stepper" role="group" [attr.aria-label]="type.name[i18n.locale()]">
                        <button type="button" [attr.aria-label]="t.less" (click)="add(type.id, -1)">
                          @if (count === 1) { <svg lucideX [size]="16" aria-hidden="true"></svg> } @else { <svg lucideMinus [size]="16" aria-hidden="true"></svg> }
                        </button>
                        <output aria-live="polite">{{ count }}</output>
                        <button type="button" [attr.aria-label]="t.more" [disabled]="full(type)" (click)="add(type.id, 1)"><svg lucidePlus [size]="16" aria-hidden="true"></svg></button>
                      </div>
                    </div>
                  }
                }
                @if (quantity() === 0) { <p class="muted none">{{ t.empty }}</p> }
                <p class="sum"><span>{{ t.tickets }}</span> <b>{{ i18n.money(subtotal()) }}</b></p>
              </div>
              @if (s.opensAt) { <p class="opens" role="status">{{ t.opensAt(i18n.dateTime(s.opensAt)) }}</p> }
              @if (s.rules) { <details class="rules"><summary>{{ t.rules }}</summary><p>{{ s.rules }}</p><p class="muted small">{{ t.rulesNote }}</p></details> }
              @if (error(); as code) { <p class="error" role="alert">{{ t.errors[code] ?? t.errors['failed'] }}</p> }
                <button class="button primary" type="button" [disabled]="busy() || !ready() || quantity() === 0 || !!s.opensAt" (click)="reserve()">{{ t.reserve }}</button>
                <p class="muted small">{{ t.holdNote }}</p>
            </aside>
          </div>
        </section>
      }
      <p class="muted small">{{ s.event.published ? t.publishedEvent : t.demoEvent(s.event.real) }} {{ t.queueNote }}</p>
    } @else {
      <app-not-found />
    }
  `,
})
export class ShopPage {
  readonly sale = input.required<SaleData | null>();

  protected readonly i18n = inject(I18n);
  /** Imaginea evenimentului, tipărită pe fiecare bilet. */
  protected readonly photo = computed(() => { const src = this.sale()?.event.photo; return src ? `url("${src}")` : null; });
  protected readonly texts = shopTexts();
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  /** Pornim cu un bilet din primul tip liber, ca pe prototip. */
  private readonly picked = linkedSignal<Readonly<Record<string, number>>>(() => {
    const first = this.sale()?.types.find((type) => type.available > 0);
    return first ? { [first.id]: 1 } : {};
  });
  protected readonly prices = computed(() => {
    const prices = (this.sale()?.types ?? []).map((type) => type.price);
    const [min, max] = [Math.min(...prices), Math.max(...prices)];
    return min === max ? this.i18n.money(min) : `${this.i18n.money(min)} – ${this.i18n.money(max)}`;
  });
  private readonly admission = signal<Admission | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly ready = computed(() => !this.sale()?.waitingRoom || this.admission()?.admitted);
  protected readonly waiting = computed(() => {
    const admission = this.admission();
    return admission && !admission.admitted ? admission : undefined;
  });
  protected readonly quantity = computed(() =>
    Object.values(this.picked()).reduce((sum, count) => sum + count, 0),
  );
  protected readonly subtotal = computed(() =>
    (this.sale()?.types ?? []).reduce((sum, type) => sum + type.price * this.count(type.id), 0),
  );
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const title = inject(Title);
    effect(() => {
      const sale = this.sale();
      if (sale) title.setTitle(`${this.texts().shop.title}: ${sale.event.title} · Yey or Ney`);
    });
    afterNextRender(() => {
      if (this.sale()?.waitingRoom) void this.ask();
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected count(id: string): number {
    return this.picked()[id] ?? 0;
  }

  protected full(type: SaleData['types'][number]): boolean {
    return this.count(type.id) >= type.available || this.quantity() >= this.sale()!.maxTickets;
  }

  protected add(id: string, step: 1 | -1) {
    this.picked.update((picked) => ({ ...picked, [id]: Math.max(0, (picked[id] ?? 0) + step) }));
  }

  /** Întreabă dacă i-a venit rândul; întrebarea îi păstrează și locul. */
  private async ask() {
    try {
      const url = `/api/sales/${this.sale()!.event.slug}/enter`;
      this.admission.set(await firstValueFrom(this.http.post<Admission>(url, {})));
    } catch {
      // Rețeaua a căzut o clipă; încercăm din nou.
    }
    if (!this.admission()?.admitted) this.timer = setTimeout(() => void this.ask(), ASK_EVERY);
  }

  protected async reserve() {
    this.busy.set(true);
    this.error.set('');
    const { slug } = this.sale()!.event;
    try {
      const { order } = await firstValueFrom(
        this.http.post<{ order: string }>(`/api/sales/${slug}/reserve`, { items: this.picked() }),
      );
      await this.router.navigate(['/comanda', order]);
    } catch (error) {
      const code = (error as { error?: { code?: string } }).error?.code ?? 'failed';
      // Stocul s-a schimbat: arătăm numerele noi și o luăm de la capăt.
      await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
      this.error.set(code);
      if (code === 'not-admitted') void this.ask();
    } finally {
      this.busy.set(false);
    }
  }
}
