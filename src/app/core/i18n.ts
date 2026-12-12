import { Injectable, computed, inject } from '@angular/core';
import type { Reason } from '@/domain/matching';
import type { Price } from '@/domain/types';
import { en } from './messages.en';
import { ro } from './messages.ro';
import { Session } from './session';

const LONG = { day: 'numeric', month: 'long', year: 'numeric' } as const;
const noon = (day: string) => new Date(`${day}T12:00:00Z`);

@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly session = inject(Session);
  readonly locale = computed(() => this.session.current().locale);
  readonly t = computed(() => (this.locale() === 'en' ? en : ro));

  dates(start: string, end: string): string {
    return start === end
      ? this.date(noon(start), { weekday: 'long', ...LONG })
      : this.dateFormat(LONG).formatRange(noon(start), noon(end));
  }

  day(day: string): string {
    return this.date(noon(day), { weekday: 'long', day: 'numeric', month: 'long' });
  }

  fullDate(day: string): string {
    return this.date(noon(day), LONG);
  }

  time(iso: string): string {
    return this.date(new Date(iso), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }

  price(price: Price | null): string {
    const t = this.t().event;
    if (!price) return t.noPrice;
    const amount = new Intl.NumberFormat(this.tag(), {
      style: 'currency',
      currency: price.currency,
      maximumFractionDigits: 0,
    }).format(price.amount);
    return t.from(amount) + (price.plusFees ? ` ${t.plusFees}` : '');
  }

  reason(reason: Reason): string {
    const t = this.t().reason;
    switch (reason.kind) {
      case 'frequent': return t.frequent(reason.artist);
      case 'listed': return t.listed(reason.artist);
      case 'similar': return t.similar(reason.artist, reason.to);
      case 'genre': return t.genre(reason.genre);
      case 'none': return t.none;
    }
  }

  private tag() {
    return this.locale() === 'en' ? 'en-GB' : 'ro-RO';
  }

  private dateFormat(options: Intl.DateTimeFormatOptions) {
    return new Intl.DateTimeFormat(this.tag(), { timeZone: 'Europe/Bucharest', ...options });
  }

  private date(date: Date, options: Intl.DateTimeFormatOptions) {
    return this.dateFormat(options).format(date);
  }
}
