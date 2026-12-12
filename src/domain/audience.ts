import { MAYBE_THRESHOLD, matchEvent, type Catalog, type Verdict } from './matching';
import type { Taste } from './types';

/** O comunitate cu gust comun: câți oameni are și din ce orașe (ponderi care dau împreună 1). */
export interface Community {
  id: string;
  name: string;
  members: number;
  taste: Taste;
  cities: Readonly<Record<string, number>>;
}

export interface AudienceSegment {
  id: string;
  name: string;
  members: number;
  score: number;
  verdict: Verdict;
  /** Câți dintre membri estimăm că s-ar potrivi cu line-up-ul. */
  reach: number;
}

export interface Audience {
  /** Toți oamenii din comunitățile luate în calcul. */
  pool: number;
  reach: number;
  segments: AudienceSegment[];
  /** Cât public aduce fiecare artist, de la cel mai căutat. */
  artists: { artistId: string; reach: number }[];
  cities: { city: string; reach: number }[];
}

/**
 * Publicul potrivit pentru un line-up. Fiecare comunitate primește scorul algoritmului de potrivire, pe gustul ei
 * de ansamblu; sub pragul de „poate” nu numărăm pe nimeni, iar peste el numărăm membrii în proporția scorului.
 * Orașele împart publicul unei comunități după ponderile ei.
 */
export function audienceFor(lineup: readonly string[], communities: readonly Community[], catalog: Catalog): Audience {
  const known = [...new Set(lineup)].filter((id) => catalog.has(id));
  const entries = known.map((artistId) => ({ artistId }));
  const pull = new Map(known.map((id) => [id, 0]));
  const cities = new Map<string, number>();
  const segments = communities.map(({ id, name, members, taste, cities: from }): AudienceSegment => {
    const match = matchEvent(entries, taste, catalog);
    const reach = match.score >= MAYBE_THRESHOLD ? Math.round((members * match.score) / 100) : 0;
    for (const artist of match.artists) {
      if (artist.score >= MAYBE_THRESHOLD) pull.set(artist.artistId, pull.get(artist.artistId)! + (members * artist.score) / 100);
    }
    for (const [city, share] of Object.entries(from)) cities.set(city, (cities.get(city) ?? 0) + reach * share);
    return { id, name, members, score: match.score, verdict: match.verdict, reach };
  });
  const ranked = <K extends string>(map: Map<string, number>, key: K) =>
    [...map]
      .map(([name, reach]) => ({ [key]: name, reach: Math.round(reach) }) as Record<K, string> & { reach: number })
      .filter((one) => one.reach > 0)
      .sort((a, b) => b.reach - a.reach || a[key].localeCompare(b[key]));
  return {
    pool: communities.reduce((sum, one) => sum + one.members, 0),
    reach: segments.reduce((sum, one) => sum + one.reach, 0),
    segments: segments.sort((a, b) => b.reach - a.reach || b.score - a.score),
    artists: ranked(pull, 'artistId'),
    cities: ranked(cities, 'city'),
  };
}
