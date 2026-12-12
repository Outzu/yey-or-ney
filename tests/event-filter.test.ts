import { describe, expect, it } from 'vitest';
import { eventFilter, periodRange } from '@/domain/event-filter';
import type { Genre } from '@/domain/types';

const event = (startDate: string, endDate = startDate, city = 'București') => ({ startDate, endDate, city });
const rock = new Set<Genre>(['rock']);

describe('filtrul de evenimente', () => {
  it('știe weekendul, luna, următoarele 3 luni și vara', () => {
    expect(periodRange('weekend', '2026-12-09')).toEqual({ from: '2026-12-11', to: '2026-12-13' });
    expect(periodRange('weekend', '2026-12-13')).toEqual({ from: '2026-12-11', to: '2026-12-13' });
    expect(periodRange('weekend', '2026-12-31')).toEqual({ from: '2027-01-01', to: '2027-01-03' });
    expect(periodRange('luna', '2026-12-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange('3luni', '2026-11-30')).toEqual({ from: '2026-11-30', to: '2027-02-28' });
    expect(periodRange('vara', '2026-12-12')).toEqual({ from: '2027-06-01', to: '2027-08-31' });
    expect(periodRange('vara', '2027-07-10')).toEqual({ from: '2027-06-01', to: '2027-08-31' });
    expect(periodRange('altceva', '2026-12-12')).toEqual({});
  });

  it('păstrează festivalurile care se suprapun doar parțial cu perioada', () => {
    const keep = eventFilter({ dela: '2027-07-10', panala: '2027-07-12' }, '2026-12-12');
    expect(keep(event('2027-07-08', '2027-07-11'), rock)).toBe(true);
    expect(keep(event('2027-07-12'), rock)).toBe(true);
    expect(keep(event('2027-07-13'), rock)).toBe(false);
  });

  it('pune datele alese înaintea perioadei și ignoră datele greșite', () => {
    expect(eventFilter({ cand: 'vara', dela: '2027-01-01' }, '2026-12-12')(event('2027-01-29'), rock)).toBe(true);
    expect(eventFilter({ dela: 'ieri' }, '2026-12-12')(event('2020-01-01'), rock)).toBe(true);
  });

  it('filtrează după oraș și gen', () => {
    expect(eventFilter({ oras: 'Brașov' }, '2026-12-12')(event('2027-01-01'), rock)).toBe(false);
    expect(eventFilter({ gen: 'rock', oras: 'București' }, '2026-12-12')(event('2027-01-01'), rock)).toBe(true);
    expect(eventFilter({ gen: 'jazz' }, '2026-12-12')(event('2027-01-01'), rock)).toBe(false);
  });
});
