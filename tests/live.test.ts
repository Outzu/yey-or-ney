import { describe, expect, it } from 'vitest';
import { CELL, CYCLE_MS, defaultSite, density, offset, parseSite, simulate, siteArea } from '@/domain/live';
import { parseDraft } from '@/domain/organizer';
import { handleGet } from '@/server/api';
import type { LiveData } from '@/domain/live';

const center = { lat: 44.43, lng: 26.1 };
const site = defaultSite(center, ['Scena Mare', 'Cort']);

describe('simularea hărții live', () => {
  it('împarte toți oamenii între eveniment, drum și acasă, la orice oră', () => {
    for (const now of [0, 77_000, CYCLE_MS / 2, CYCLE_MS * 3.4]) {
      const { counts, zones, heat } = simulate(center, site, 6000, 3, now);
      expect(counts.here + counts.coming + counts.home).toBe(6000);
      expect(Math.min(counts.here, counts.coming, counts.home)).toBeGreaterThan(300);
      // Zonele și pătratele de căldură numără doar oamenii din incintă.
      expect(Math.abs(zones.reduce((a, b) => a + b, 0) - counts.here)).toBeLessThan(20);
      expect(Math.abs(heat.reduce((a, b) => a + b.people, 0) - counts.here)).toBeLessThan(heat.length);
    }
  });
  it('e aceeași pentru toți în același moment și se mișcă în timp', () => {
    expect(simulate(center, site, 6000, 3, 50_000)).toEqual(simulate(center, site, 6000, 3, 50_000));
    expect(simulate(center, site, 6000, 3, 50_000).friends).not.toEqual(simulate(center, site, 6000, 3, 53_000).friends);
  });
  it('ține mulțimea din incintă aproape de zone, iar scenele atrag cel mai mult', () => {
    const { heat, zones } = simulate(center, site, 6000, 0, 10_000);
    for (const cell of heat) expect(Math.hypot(cell.lat - center.lat, cell.lng - center.lng)).toBeLessThan(0.004);
    expect(Math.max(...zones)).toBe(Math.max(zones[0]!, zones[1]!));
  });
});

describe('incinta desenată de organizator', () => {
  const draft = { title: 'x', description: '', city: 'Iași', venue: '', startDate: '2027-05-01', capacity: 100, price: 10, sets: [], budget: [], sponsors: [], tips: [] };
  const good = { perimeter: [{ lat: 47.1, lng: 27.6 }, { lat: 47.2, lng: 27.6 }, { lat: 47.2, lng: 27.7 }], zones: [{ name: ' Scena 1 ', kind: 'stage', lat: 47.15, lng: 27.62 }] };

  it('se salvează în ciornă, curățată', () => {
    const parsed = parseDraft({ ...draft, site: good }, () => true);
    expect(parsed).toMatchObject({ site: { perimeter: good.perimeter, zones: [{ name: 'Scena 1', kind: 'stage' }] } });
    expect(parseDraft(draft, () => true)).not.toHaveProperty('site');
  });
  it.each([
    ['coordonate greșite', { ...good, perimeter: [{ lat: 200, lng: 1 }] }],
    ['fel de zonă necunoscut', { ...good, zones: [{ name: 'x', kind: 'vip', lat: 1, lng: 1 }] }],
    ['zonă fără nume', { ...good, zones: [{ name: ' ', kind: 'bar', lat: 1, lng: 1 }] }],
    ['prea multe puncte', { ...good, perimeter: Array.from({ length: 41 }, () => ({ lat: 1, lng: 1 })) }],
    ['altceva decât liste', { perimeter: 'x', zones: [] }],
  ])('respinge %s', (_, bad) => {
    expect(parseSite(bad)).toBeUndefined();
    expect(parseDraft({ ...draft, site: bad }, () => true)).toBe('invalid');
  });
});

describe('/api/events/:slug/live', () => {
  const get = async (path: string) => (await handleGet(path, '')) as { status: number; body?: LiveData };

  it('nu arată prieteni vizitatorilor și folosește incinta desenată când există', async () => {
    const drawn = (await get('/api/events/nibiru-live/live')).body!;
    expect(drawn.friends).toBeNull();
    expect(drawn.drawn).toBe(true);
    expect(drawn.zones.map((zone) => zone.name)).toContain('Beach Stage');
    const ours = (await get('/api/events/ponton-fest-2027/live')).body!;
    expect(ours.drawn).toBe(false);
    expect(ours.zones.filter((zone) => zone.kind === 'stage').map((zone) => zone.name)).toEqual(['Ponton', 'Pădure', 'Barca']);
    expect(ours.counts.here + ours.counts.coming + ours.counts.home).toBe(1920);
  });
  it('nu există pentru un eveniment încheiat sau necunoscut', async () => {
    expect((await get('/api/events/toamna-la-hala-2026/live')).status).toBe(404);
    expect((await get('/api/events/nu-exista/live')).status).toBe(404);
  });
});

describe('prietenii de pe harta live', () => {
  it('se mișcă încet: câțiva metri între două actualizări, cât stau în incintă', () => {
    for (const now of [0, 400_000, 1_300_000]) {
      const [a, b] = [simulate(center, site, 6000, 5, now).friends, simulate(center, site, 6000, 5, now + 3000).friends];
      a.forEach((friend, i) => {
        if (friend.status !== 'here' || b[i]!.status !== 'here') return;
        expect(Math.hypot(friend.lat - b[i]!.lat, friend.lng - b[i]!.lng) * 111_320).toBeLessThan(15);
      });
    }
  });
});

it('densitatea e oameni pe metru pătrat: media pe incintă și vârful pe un pătrat din heatmap', () => {
  const corner = { lat: 44.43, lng: 26.1 };
  // Un pătrat de 100 m pe 200 m.
  const site = { perimeter: [corner, offset(corner, 100, 0), offset(corner, 100, 200), offset(corner, 0, 200)], zones: [] };
  expect(Math.abs(siteArea(site) - 20_000)).toBeLessThan(40);
  const found = density(site, 5000, [{ people: 484 }, { people: 968 }]);
  expect(found.average).toBe(0.25);
  expect(found.peak).toBe(Math.round((968 / CELL ** 2) * 100) / 100);
  expect(density({ perimeter: [], zones: [] }, 100, []).average).toBe(0);
});
