import type { EventRecord, Genre } from './types';

/** Perioadele scurte din filtrul de evenimente; valorile apar în URL. */
export const PERIODS = ['weekend', 'luna', '3luni', 'vara'] as const;
export type Period = (typeof PERIODS)[number];

export interface EventFilter {
  cand?: string;
  dela?: string;
  panala?: string;
  gen?: string;
  oras?: string;
}

interface DayRange {
  from?: string;
  to?: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Anul verii care urmează sau care e în curs. */
export const summerYear = (today: string) => Number(today.slice(0, 4)) + (today.slice(5) > '08-31' ? 1 : 0);

/** `today` e ziua din România, ca „2026-12-12”. */
export function periodRange(period: string | undefined, today: string): DayRange {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number];
  const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  switch (period) {
    case 'weekend': {
      // De vineri până duminică; sâmbăta și duminica înseamnă weekendul în curs.
      const weekday = new Date(`${today}T00:00:00Z`).getUTCDay() || 7;
      return { from: iso(year, month - 1, day + 5 - weekday), to: iso(year, month - 1, day + 7 - weekday) };
    }
    case 'luna':
      return { from: iso(year, month - 1, 1), to: iso(year, month, 0) };
    case '3luni': {
      // 30 noiembrie + 3 luni se oprește în ultima zi din februarie.
      const lastDay = new Date(Date.UTC(year, month + 3, 0)).getUTCDate();
      return { from: today, to: iso(year, month + 2, Math.min(day, lastDay)) };
    }
    case 'vara':
      return { from: `${summerYear(today)}-06-01`, to: `${summerYear(today)}-08-31` };
    default:
      return {};
  }
}

/** Datele alese de om au prioritate față de perioada scurtă. Valorile necunoscute nu filtrează nimic. */
export function eventFilter(filter: EventFilter, today: string) {
  const valid = (day?: string) => (day && DAY.test(day) ? day : undefined);
  const chosen = { from: valid(filter.dela), to: valid(filter.panala) };
  const { from, to } = chosen.from || chosen.to ? chosen : periodRange(filter.cand, today);
  return (event: Pick<EventRecord, 'startDate' | 'endDate' | 'city'>, genres: ReadonlySet<Genre>) =>
    (!from || event.endDate >= from) &&
    (!to || event.startDate <= to) &&
    (!filter.oras || event.city === filter.oras) &&
    (!filter.gen || genres.has(filter.gen as Genre));
}
