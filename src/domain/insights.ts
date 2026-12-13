import { audienceFor, type Audience, type Community } from './audience';
import type { Catalog } from './matching';
import type { DraftContent } from './organizer';
import { ticketsOf } from './publish';

/** O schimbare propusă, cu cifrele din care a ieșit; textul îl scrie pagina, în limba omului. */
export type Suggestion =
  | { kind: 'no-artists' }
  /** `gain`: câți oameni ar trage artistul, alături de line-up-ul de acum. */
  | { kind: 'add-artist'; artistId: string; gain: number }
  | { kind: 'drop-artist'; artistId: string }
  | { kind: 'unknown-performers'; count: number }
  | { kind: 'city'; city: string; reach: number; here: number }
  | { kind: 'capacity-high'; capacity: number; reach: number }
  | { kind: 'capacity-low'; capacity: number; reach: number }
  | { kind: 'promote'; segment: string; reach: number }
  | { kind: 'loss'; breakEven: number; capacity: number };

export interface Money {
  /** Încasări dacă se vinde tot, în lei. */
  potential: number;
  /** Încasări la gradul de ocupare estimat din publicul potrivit. */
  expected: number;
  costs: number;
  result: number;
  /** Câte bilete acoperă costurile, la prețul mediu; null când nu se vând bilete. */
  breakEven: number | null;
  averagePrice: number;
}

export interface Insights {
  audience: Audience;
  /** Publicul potrivit raportat la capacitate, în procente; null fără capacitate. */
  fill: number | null;
  money: Money;
  suggestions: Suggestion[];
}

const ADD_IDEAS = 3;

/**
 * Analiza unui plan: publicul potrivit din comunități, banii la ocuparea estimată și ce schimbări ar ajuta.
 * Totul iese din aceleași cifre ca unealta „Publicul potrivit”; nimic nu e inventat peste ele.
 */
export function insightsFor(content: DraftContent, communities: readonly Community[], catalog: Catalog): Insights {
  const lineup = [...new Set(content.sets.map((set) => set.artistId))];
  const audience = audienceFor(lineup, communities, catalog);
  const seats = content.free ? content.capacity : ticketsOf(content).reduce((sum, ticket) => sum + ticket.capacity, 0) || content.capacity;
  const fill = seats > 0 ? Math.round((audience.reach / seats) * 100) : null;

  const tickets = ticketsOf(content);
  const potential = tickets.reduce((sum, ticket) => sum + ticket.price * ticket.capacity, 0);
  const sold = tickets.reduce((sum, ticket) => sum + ticket.capacity, 0);
  const averagePrice = sold ? Math.round(potential / sold) : 0;
  const expected = Math.round(potential * Math.min(1, (fill ?? 0) / 100));
  const costs = content.budget.reduce((sum, cost) => sum + cost.amount, 0);
  const breakEven = averagePrice > 0 ? Math.ceil(costs / averagePrice) : null;
  const money: Money = { potential, expected, costs, result: expected - costs, breakEven, averagePrice };

  const suggestions: Suggestion[] = [];
  const known = lineup.filter((id) => catalog.has(id));
  if (!lineup.length) suggestions.push({ kind: 'no-artists' });
  if (lineup.length > known.length) suggestions.push({ kind: 'unknown-performers', count: lineup.length - known.length });

  // Ce artiști din catalog ar trage cel mai mult public, puși alături de cei deja aleși: cât cântărește fiecare
  // în line-up-ul lărgit. Scorul unui eveniment e o medie, deci un nume în plus nu crește neapărat totalul.
  const gains = [...catalog.values()]
    .filter((artist) => !artist.fictional && !lineup.includes(artist.id))
    .map((artist) => ({
      artistId: artist.id,
      gain: audienceFor([...known, artist.id], communities, catalog).artists.find((one) => one.artistId === artist.id)?.reach ?? 0,
    }))
    .filter((one) => one.gain > 0)
    .sort((a, b) => b.gain - a.gain || a.artistId.localeCompare(b.artistId));
  for (const { artistId, gain } of gains.slice(0, ADD_IDEAS)) suggestions.push({ kind: 'add-artist', artistId, gain });

  // Artiștii din catalog care nu trag pe nimeni din comunitățile noastre.
  if (known.length > 1) {
    const pulling = new Set(audience.artists.map((one) => one.artistId));
    for (const artistId of known.filter((id) => !pulling.has(id)).slice(0, 2)) suggestions.push({ kind: 'drop-artist', artistId });
  }

  const top = audience.cities[0];
  const here = audience.cities.find((one) => one.city.toLowerCase() === content.city.trim().toLowerCase())?.reach ?? 0;
  if (top && content.city.trim() && top.city.toLowerCase() !== content.city.trim().toLowerCase() && top.reach > here * 1.5) {
    suggestions.push({ kind: 'city', city: top.city, reach: top.reach, here });
  }

  if (fill !== null && audience.reach > 0) {
    if (fill < 60) suggestions.push({ kind: 'capacity-high', capacity: seats, reach: audience.reach });
    else if (fill > 150) suggestions.push({ kind: 'capacity-low', capacity: seats, reach: audience.reach });
  }
  const best = audience.segments[0];
  if (best && best.reach > 0) suggestions.push({ kind: 'promote', segment: best.name, reach: best.reach });
  if (breakEven !== null && costs > 0 && breakEven > sold) suggestions.push({ kind: 'loss', breakEven, capacity: sold });
  return { audience, fill, money, suggestions };
}
