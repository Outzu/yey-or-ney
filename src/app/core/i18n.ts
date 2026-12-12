import { Injectable, computed, inject } from '@angular/core';
import { FIT, type FitNote, type Reason } from '@/domain/matching';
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

  /** Pentru bilete mici: „22 iul. – 24 iul. 2027”. */
  shortDates(start: string, end: string): string {
    const format = this.dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });
    return start === end ? format.format(noon(start)) : format.formatRange(noon(start), noon(end));
  }

  /** Pentru afișe: „22.07.2027”. */
  numericDate(day: string): string {
    return this.date(noon(day), { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  day(day: string): string {
    return this.date(noon(day), { weekday: 'long', day: 'numeric', month: 'long' });
  }

  fullDate(day: string): string {
    return this.date(noon(day), LONG);
  }

  /** Zi și oră, pe ceasul României: „1 mai 2027, 10:00”. */
  dateTime(iso: string): string {
    return this.date(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }

  time(iso: string): string {
    return this.date(new Date(iso), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }

  amount(price: Price): string {
    return new Intl.NumberFormat(this.tag(), {
      style: 'currency',
      currency: price.currency,
      maximumFractionDigits: 0,
    }).format(price.amount);
  }

  count(value: number): string {
    return new Intl.NumberFormat(this.tag()).format(value);
  }

  /** Sumele din vânzări sunt în bani: 4500 → „45,00 RON”. */
  money(bani: number): string {
    const digits = bani % 100 === 0 ? 0 : 2;
    const amount = new Intl.NumberFormat(this.tag(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return `${amount.format(bani / 100)} lei`;
  }

  reason(reason: Reason): string {
    const t = this.t().reason;
    switch (reason.kind) {
      case 'frequent': return t.frequent(reason.artist);
      case 'team': return t.team(reason.artist);
      case 'listed': return t.listed(reason.artist);
      case 'similar': return t.similar(reason.artist, reason.to);
      case 'genre': return t.genre(reason.genre);
      case 'chosen': return t.chosen(reason.genre);
      case 'none': return t.none;
    }
  }

  /** De ce a urcat sau a coborât scorul după răspunsurile practice din chestionar. */
  fit(note: FitNote): string {
    const t = this.t().reason.fit;
    switch (note.kind) {
      case 'night': return t.night(FIT.night);
      case 'other-night': return t.otherNight(FIT.otherNight);
      case 'far': return t.far(note.km, note.points);
      case 'budget': return t.budget(note.price, note.points);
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
