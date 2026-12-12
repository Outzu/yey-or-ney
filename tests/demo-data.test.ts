import { describe, expect, it } from 'vitest';
import { EVENTS } from '@/data/events';
import type { SalesReport } from '@/domain/api';
import { withDemoSales } from '@/domain/demo-sales';
import { toProgram } from '@/domain/organizer';
import { checkProposal, clashes, clashScore, closers, isPlayable, optimizeProgram } from '@/domain/program';
import { getArtists } from '@/server/catalog';

const now = '2026-12-12T18:00';
const festivals = ['nibiru-live', 'neon-pe-bega', 'sapte-coline-fest-2027', 'ponton-fest-2027', 'curtea-fabricii-2027'];

describe('programele demo', () => {
  it.each(festivals)('%s are suprapuneri pe care optimizatorul le reduce, cu ultimele seturi pe loc', async (slug) => {
    const artists = await getArtists();
    const sets = toProgram(EVENTS.find((event) => event.slug === slug)!.sets);
    expect(isPlayable(sets)).toBe(true);
    const fixed = new Set(closers(sets));
    const before = clashScore(clashes(sets, artists));
    // Ceas oprit: rezultatul nu depinde de cât de ocupat e calculatorul.
    const better = optimizeProgram(sets, fixed, artists, now, 1, () => 0);
    const after = clashScore(clashes(better, artists));
    expect(checkProposal(sets, better, fixed, now)).toBeUndefined();
    expect(before).toBeGreaterThan(0);
    expect(after).toBeLessThanOrEqual(before * 0.75);
  });
});

describe('vânzările demo', () => {
  const report = (endDate: string): SalesReport => ({
    event: { slug: 'ponton-fest-2027', title: 'x', startDate: endDate, endDate, venue: 'x', city: 'x' } as SalesReport['event'],
    orders: 1, gross: 15000, discount: 0, net: 15000, waiting: 0,
    types: [
      { name: { ro: 'a', en: 'a' }, price: 15000, capacity: 1800, sold: 1, held: 2, available: 1797 },
      { name: { ro: 'b', en: 'b' }, price: 32000, capacity: 120, sold: 0, held: 0, available: 120 },
    ],
    promos: [{ code: 'YEY10', used: 0, maxUses: 100 }],
    days: [{ day: '2026-12-12', net: 15000 }],
  });

  it.each([['viitor', '2027-07-24'], ['încheiat', '2026-10-17']])('se potrivesc la ban, la un eveniment %s', (_, end) => {
    const result = withDemoSales(report(end), '2026-12-12');
    for (const type of result.types) {
      expect(type.sold + type.held + type.available).toBe(type.capacity);
      expect(Math.min(type.sold, type.held, type.available)).toBeGreaterThanOrEqual(0);
    }
    expect(result.gross).toBe(result.types.reduce((sum, type) => sum + type.sold * type.price, 0));
    expect(result.net).toBe(result.gross - result.discount);
    expect(result.discount).toBeGreaterThan(0);
    expect(result.promos[0]!.used).toBeLessThanOrEqual(100);
    expect(result.days.length).toBeLessThanOrEqual(14);
    expect(result.days.reduce((sum, day) => sum + day.net, 0)).toBeLessThanOrEqual(result.net);
    expect(result.orders).toBeLessThanOrEqual(result.types.reduce((sum, type) => sum + type.sold, 0));
  });
  it('sunt aceleași la fiecare deschidere', () => {
    expect(withDemoSales(report('2027-07-24'), '2026-12-12')).toEqual(withDemoSales(report('2027-07-24'), '2026-12-12'));
  });
});
