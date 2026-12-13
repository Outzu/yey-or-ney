import type { Community } from '@/domain/audience';
import type { Genre } from '@/domain/types';
import { ARTISTS } from './artists';

/**
 * Fani simulați, ca și cum platforma ar avea peste o mie de conturi cu gusturi diferite. Sunt generați determinist
 * (aceeași sămânță dă mereu aceiași fani), deci cifrele din unelte nu se schimbă de la o pornire la alta.
 * Nu sunt oameni reali: fiecare are un tipar de gust, un oraș și câțiva artiști ascultați, din catalog.
 */
export const SIMULATED_FANS = 1200;

interface Pattern { id: string; name: string; share: number; genres: Genre[]; cities: Record<string, number> }

const PATTERNS: Pattern[] = [
  { id: 'seg-manele', name: 'Fani de manele', share: 0.17, genres: ['manele'], cities: { București: 0.34, Craiova: 0.2, Constanța: 0.14, Iași: 0.12, Timișoara: 0.1, Brașov: 0.1 } },
  { id: 'seg-trap', name: 'Fani de trap și hip-hop', share: 0.19, genres: ['trap', 'hiphop'], cities: { București: 0.38, 'Cluj-Napoca': 0.16, Constanța: 0.14, Iași: 0.12, Timișoara: 0.1, Craiova: 0.1 } },
  { id: 'seg-electronic', name: 'Fani de techno și house', share: 0.16, genres: ['techno', 'house', 'edm', 'dnb'], cities: { 'Cluj-Napoca': 0.3, București: 0.3, Timișoara: 0.16, Constanța: 0.12, Iași: 0.07, Brașov: 0.05 } },
  { id: 'seg-pop', name: 'Fani de pop', share: 0.15, genres: ['pop'], cities: { București: 0.32, 'Cluj-Napoca': 0.15, Iași: 0.15, Timișoara: 0.13, Brașov: 0.13, Constanța: 0.12 } },
  { id: 'seg-rock', name: 'Fani de rock și indie', share: 0.13, genres: ['rock', 'indie', 'folk'], cities: { București: 0.3, 'Cluj-Napoca': 0.22, Timișoara: 0.16, Iași: 0.14, Sibiu: 0.1, Brașov: 0.08 } },
  { id: 'seg-metal', name: 'Fani de metal', share: 0.07, genres: ['metal'], cities: { București: 0.32, 'Cluj-Napoca': 0.2, Sibiu: 0.16, Timișoara: 0.14, Brașov: 0.1, Iași: 0.08 } },
  { id: 'seg-jazz', name: 'Fani de jazz și soul', share: 0.05, genres: ['jazz', 'soul'], cities: { București: 0.36, Sibiu: 0.2, 'Cluj-Napoca': 0.18, Timișoara: 0.14, Brașov: 0.12 } },
  { id: 'seg-scena', name: 'Public de teatru și stand-up', share: 0.05, genres: ['theatre', 'standup'], cities: { București: 0.42, 'Cluj-Napoca': 0.18, Iași: 0.14, Timișoara: 0.14, Brașov: 0.12 } },
  { id: 'seg-sport', name: 'Suporteri', share: 0.03, genres: ['sport'], cities: { București: 0.36, 'Cluj-Napoca': 0.24, Craiova: 0.2, Constanța: 0.1, Timișoara: 0.1 } },
];

/** Generator mic, cu sămânță: mulberry32. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weighted<T>(random: () => number, items: readonly (readonly [T, number])[]): T {
  let left = random() * items.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [item, weight] of items) if ((left -= weight) <= 0) return item;
  return items[items.length - 1]![0];
}

function build(): Community[] {
  const random = seeded(2027);
  const real = ARTISTS.filter((artist) => !artist.fictional);
  const pool = (genres: readonly Genre[]) => real.filter((artist) => artist.genres.some((genre) => genres.includes(genre)));
  const sums = new Map(PATTERNS.map((pattern) => [pattern.id, { members: 0, taste: new Map<string, number>(), cities: new Map<string, number>() }]));
  for (let fan = 0; fan < SIMULATED_FANS; fan += 1) {
    const pattern = weighted(random, PATTERNS.map((one) => [one, one.share] as const));
    const sum = sums.get(pattern.id)!;
    const city = weighted(random, Object.entries(pattern.cities));
    sum.members += 1;
    sum.cities.set(city, (sum.cities.get(city) ?? 0) + 1);
    // Patru până la opt artiști din tiparul lui, plus unul sau doi din altă parte: nimeni nu ascultă un singur gen.
    const own = pool(pattern.genres);
    const other = pool(weighted(random, PATTERNS.filter((one) => one !== pattern).map((one) => [one, one.share] as const)).genres);
    const picks = new Map<string, number>();
    for (let n = 4 + Math.floor(random() * 5); n > 0 && own.length; n -= 1) picks.set(own[Math.floor(random() * own.length)]!.id, 0.4 + random() * 0.6);
    for (let n = 1 + Math.floor(random() * 2); n > 0 && other.length; n -= 1) {
      const id = other[Math.floor(random() * other.length)]!.id;
      if (!picks.has(id)) picks.set(id, 0.15 + random() * 0.3);
    }
    for (const [id, weight] of picks) sum.taste.set(id, (sum.taste.get(id) ?? 0) + weight);
  }
  return PATTERNS.map((pattern) => {
    const { members, taste, cities } = sums.get(pattern.id)!;
    // Gustul de ansamblu, adus la scara 0..1 față de cel mai ascultat artist al segmentului.
    const top = Math.max(...taste.values(), 1);
    return {
      id: pattern.id, name: pattern.name, members,
      taste: Object.fromEntries([...taste].map(([id, weight]) => [id, Math.round((weight / top) * 100) / 100]).filter(([, weight]) => (weight as number) >= 0.05)),
      cities: Object.fromEntries([...cities].map(([city, count]) => [city, count / members])),
    };
  }).filter((one) => one.members > 0);
}

/** Segmentele de public ieșite din fanii simulați; uneltele organizatorului le citesc alături de comunități. */
export const FAN_SEGMENTS: readonly Community[] = build();
