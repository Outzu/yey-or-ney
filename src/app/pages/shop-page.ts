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
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideMinus, LucidePlus, LucideUsers } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { SaleData } from '@/domain/api';
import type { Admission } from '@/domain/sales';
import { I18n } from '../core/i18n';
import { shopTexts } from '../core/shop-texts';
import { Session } from '../core/session';
import { NotFound } from './not-found';

const ASK_EVERY = 2500;

/** Alegerea biletelor, după sala de așteptare acolo unde există. */
@Component({
  selector: 'app-shop-page',
  imports: [LucideArrowLeft, LucideMinus, LucidePlus, LucideUsers, NotFound, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().shop;
    @if (sale(); as s) {
      <a class="back" [routerLink]="['/evenimente', s.event.slug]"><svg lucideArrowLeft [size]="16" aria-hidden="true"></svg> {{ s.event.title }}</a>
      <h1>{{ t.title }}</h1>
      <p class="muted">{{ i18n.dates(s.event.startDate, s.event.endDate) }} · {{ s.event.venue }}, {{ s.event.city }}</p>
      <p class="muted small">{{ t.demoEvent }}</p>

      @if (!session.current().user) {
        <section class="panel">
          <p>{{ t.signIn }}</p>
          <a class="button primary" routerLink="/cont">{{ i18n.t().nav.signIn }}</a>
        </section>
      } @else if (waiting(); as queue) {
        <section class="panel queue" role="status">
          <svg lucideUsers [size]="32" aria-hidden="true"></svg>
          <h2>{{ t.waitingTitle }}</h2>
          <p class="ahead">{{ queue.ahead }}</p>
          <p>{{ t.ahead(queue.ahead) }}</p>
          <p class="muted small">{{ t.waitingNote }}</p>
        </section>
      } @else {
        <section class="panel">
          <ul>
            @for (type of s.types; track type.id) {
              <li>
                <div class="what">
                  <strong>{{ type.name[i18n.locale()] }}</strong>
                  <span>{{ i18n.money(type.price) }}</span>
                  <small [class.few]="type.available > 0 && type.available <= 10">{{ t.left(type.available) }}</small>
                </div>
                <div class="stepper" role="group" [attr.aria-label]="type.name[i18n.locale()]">
                  <button type="button" [attr.aria-label]="t.less" [disabled]="!count(type.id)" (click)="add(type.id, -1)"><svg lucideMinus [size]="18" aria-hidden="true"></svg></button>
                  <output aria-live="polite">{{ count(type.id) }}</output>
                  <button type="button" [attr.aria-label]="t.more" [disabled]="count(type.id) >= type.available || quantity() >= s.maxTickets" (click)="add(type.id, 1)"><svg lucidePlus [size]="18" aria-hidden="true"></svg></button>
                </div>
              </li>
            }
          </ul>
          <div class="sum">
            <span>{{ t.max(s.maxTickets) }}</span>
            <strong>{{ i18n.money(subtotal()) }}</strong>
          </div>
          @if (error(); as code) { <p class="error" role="alert">{{ t.errors[code] ?? t.errors['failed'] }}</p> }
          <button class="button primary" type="button" [disabled]="busy() || !ready() || quantity() === 0" (click)="reserve()">{{ t.reserve }}</button>
          <p class="muted small">{{ t.holdNote }}</p>
        </section>
      }
    } @else {
      <app-not-found />
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); max-width: 42rem; margin-inline: auto; }
    .back { display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--tap); color: var(--color-text-muted); font-size: var(--text-sm); text-decoration: none; }
    .panel { display: grid; gap: var(--space-4); margin-top: var(--space-3); }
    li { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding-block: var(--space-4); border-bottom: 2px dashed var(--color-perforation); }
    .what { display: grid; gap: 2px; }
    .what strong { font-size: 1.0625rem; }
    small { color: var(--color-text-muted); }
    .few { color: var(--color-maybe); font-weight: 600; }
    .stepper { display: flex; align-items: center; gap: var(--space-2); }
    .stepper button { display: grid; place-items: center; width: var(--tap); height: var(--tap); padding: 0; background: var(--color-surface-raised); border: 1px solid var(--color-line-strong); border-radius: 50%; }
    .stepper button:disabled { opacity: 0.35; cursor: not-allowed; }
    output { min-width: 1.5rem; text-align: center; font-weight: 800; font-variant-numeric: tabular-nums; }
    .sum { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-3); color: var(--color-text-muted); font-size: var(--text-sm); }
    .sum strong { color: var(--color-text); font: 800 1.5rem/1.2 var(--font-display); }
    .error { color: var(--color-danger); font-weight: 600; }
    .queue { justify-items: center; text-align: center; padding-block: var(--space-7); }
    .queue svg { color: var(--color-no); }
    .ahead { font: 800 4rem/1 var(--font-display); color: var(--color-go); }
  `,
})
export class ShopPage {
  readonly sale = input.required<SaleData | null>();

  protected readonly i18n = inject(I18n);
  protected readonly texts = shopTexts();
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly picked = signal<Readonly<Record<string, number>>>({});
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
      if (this.sale()?.waitingRoom && this.session.current().user) void this.ask();
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected count(id: string): number {
    return this.picked()[id] ?? 0;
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
      // Stocul s-a schimbat: arătăm numerele noi și golim alegerea.
      await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
      this.picked.set({});
      this.error.set(code);
      if (code === 'not-admitted') void this.ask();
    } finally {
      this.busy.set(false);
    }
  }
}
