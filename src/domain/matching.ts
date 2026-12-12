import type { FanPrefs, Night } from "./taste";
import { isTeam } from "./teams";
import type { Artist, Genre, LineupEntry, Taste } from "./types";

export type Verdict = "go" | "maybe" | "no";

export type Reason =
  | { kind: "frequent"; artist: string }
  | { kind: "listed"; artist: string }
  | { kind: "team"; artist: string }
  | { kind: "similar"; artist: string; to: string }
  | { kind: "genre"; genre: Genre }
  /** Genul a fost bifat în chestionar, fără să fie (încă) ascultat des. */
  | { kind: "chosen"; genre: Genre }
  | { kind: "none" };

export interface ArtistMatch {
  artistId: string;
  score: number;
  reason: Reason;
}

export interface EventMatch {
  score: number;
  verdict: Verdict;
  reason: Reason;
  /** Toți artiștii din line-up, de la cel mai potrivit la cel mai puțin potrivit. */
  artists: ArtistMatch[];
}

export const GO_THRESHOLD = 70;
export const MAYBE_THRESHOLD = 40;

/**
 * La un festival contează mai ales artiștii preferați, nu media întregului
 * line-up. Al n-lea cel mai potrivit artist cântărește RANK_DECAY^n.
 */
const RANK_DECAY = 0.6;
const GENRE_MAX = 60;
/** Sub jumătate din genul dominant, „asculți des” nu ar fi adevărat. */
const FREQUENT_GENRE = 0.5;
/** Un gen bifat în chestionar cântărește cât unul ascultat la trei sferturi din cel dominant: 45, adică MAYBE. */
const CHOSEN_GENRE = 0.75;

export type Catalog = ReadonlyMap<string, Artist>;

export function verdictFor(score: number): Verdict {
  if (score >= GO_THRESHOLD) return "go";
  if (score >= MAYBE_THRESHOLD) return "maybe";
  return "no";
}

/** Cât de prezent e fiecare gen în ascultările fanului, 0..1 (1 = genul dominant). */
export function genreProfile(taste: Taste, catalog: Catalog): Map<Genre, number> {
  const totals = new Map<Genre, number>();
  for (const [id, weight] of Object.entries(taste)) {
    const artist = catalog.get(id);
    if (!artist) continue;
    for (const genre of artist.genres) {
      totals.set(genre, (totals.get(genre) ?? 0) + weight / artist.genres.length);
    }
  }
  const max = Math.max(0, ...totals.values());
  if (max === 0) return new Map();
  return new Map([...totals].map(([genre, total]) => [genre, total / max]));
}

function areSimilar(a: Artist, b: Artist): boolean {
  return a.similar.includes(b.id) || b.similar.includes(a.id);
}

/**
 * Scorul unui artist este cel mai puternic dintre trei semnale:
 *   îl asculți deja      70–100
 *   seamănă cu un favorit 45–80
 *   cântă genurile tale   0–60
 */
export function matchArtist(
  artist: Artist,
  taste: Taste,
  catalog: Catalog,
  genres: ReadonlyMap<Genre, number> = genreProfile(taste, catalog),
  chosen: readonly Genre[] = [],
  refused: readonly Genre[] = [],
): ArtistMatch {
  const own = taste[artist.id] ?? 0;
  if (own > 0) {
    return {
      artistId: artist.id,
      score: Math.round(70 + 30 * Math.min(1, own)),
      reason: { kind: artist.genres.includes("sport") ? "team" : own >= 0.5 ? "frequent" : "listed", artist: artist.name },
    };
  }

  let best: ArtistMatch = { artistId: artist.id, score: 0, reason: { kind: "none" } };
  // Cine a spus „nu” unui gen nu primește artiștii lui, decât dacă i-a ales chiar pe ei.
  if (artist.genres[0] && refused.includes(artist.genres[0])) return best;

  for (const [id, weight] of Object.entries(taste)) {
    const liked = catalog.get(id);
    if (!liked || weight <= 0 || !areSimilar(artist, liked)) continue;
    const score = Math.round(45 + 35 * Math.min(1, weight));
    if (score > best.score) {
      best = {
        artistId: artist.id,
        score,
        reason: { kind: "similar", artist: artist.name, to: liked.name },
      };
    }
  }

  const overlap =
    artist.genres.reduce((sum, genre) => sum + (genres.get(genre) ?? 0), 0) /
    Math.max(1, artist.genres.length);
  const genreScore = Math.round(GENRE_MAX * overlap);
  if (genreScore > best.score) {
    const strongest = artist.genres.reduce((a, b) =>
      (genres.get(b) ?? 0) > (genres.get(a) ?? 0) ? b : a,
    );
    best = {
      artistId: artist.id,
      score: genreScore,
      reason:
        (genres.get(strongest) ?? 0) >= FREQUENT_GENRE
          ? { kind: "genre", genre: strongest }
          : { kind: "none" },
    };
  }

  // Un gen bifat în chestionar: 45 de puncte. La egalitate rămâne explicația din ascultări.
  const picked = artist.genres.find((genre) => chosen.includes(genre));
  const chosenScore = Math.round(GENRE_MAX * CHOSEN_GENRE);
  if (picked && chosenScore > best.score) {
    best = { artistId: artist.id, score: chosenScore, reason: { kind: "chosen", genre: picked } };
  }

  return best;
}

export function matchEvent(
  lineup: readonly LineupEntry[],
  taste: Taste,
  catalog: Catalog,
  prefs: Pick<FanPrefs, "genres" | "refused" | "team"> = {},
): EventMatch {
  const genres = genreProfile(taste, catalog);
  // Echipa favorită contează la meciurile ei, fără să schimbe ce știm despre muzică. Cine ține cu o echipă vede și fotbal.
  const team = isTeam(prefs.team) ? prefs.team : undefined;
  const liked = team ? { ...taste, [team]: 1 } : taste;
  const chosen: readonly Genre[] = team ? [...(prefs.genres ?? []), "sport"] : (prefs.genres ?? []);
  const artists = [...new Set(lineup.map((entry) => entry.artistId))]
    .map((id) => {
      const artist = catalog.get(id);
      if (!artist) throw new Error(`Artist lipsă din catalog: ${id}`);
      return matchArtist(artist, liked, catalog, genres, chosen, prefs.refused);
    })
    .sort((a, b) => b.score - a.score);

  let weighted = 0;
  let weights = 0;
  artists.forEach((artist, rank) => {
    const weight = RANK_DECAY ** rank;
    weighted += artist.score * weight;
    weights += weight;
  });
  const score = weights === 0 ? 0 : Math.round(weighted / weights);

  const top = artists[0];
  return {
    score,
    verdict: verdictFor(score),
    // Sub pragul de MAYBE, o potrivire slabă nu e un motiv să mergi.
    reason: top && top.score >= MAYBE_THRESHOLD ? top.reason : { kind: "none" },
    artists,
  };
}

/*
 * Potrivirea practică: felul serii, drumul și bugetul. Corectează scorul din gusturi cu
 * câteva puncte, în ambele sensuri, și spune de fiecare dată de ce.
 */
export type EventFormat = Night | "stadium";

export type FitNote =
  | { kind: "night"; night: Night }
  | { kind: "other-night"; night: Night }
  | { kind: "far"; km: number; points: number }
  | { kind: "budget"; price: number; points: number };

export const FIT = {
  night: 6,
  /** Destul de mic cât un gen bifat (45) să rămână MAYBE și la alt fel de seară. */
  otherNight: -4,
  /** Peste atâția km nu mai e „în orașul meu”, respectiv „aproape”. */
  localKm: 50,
  nearKm: 250,
  farLocal: -15,
  farNear: -10,
  overBudget: -10,
  /** Biletul costă mai mult decât dublul bugetului. */
  wayOverBudget: -20,
} as const;

/** Curs rotunjit, pentru comparația cu bugetul și pentru biletele demo. */
export const EUR_IN_LEI = 5;
const ELECTRONIC: readonly Genre[] = ["edm", "techno", "house", "dnb"];

export const CITY_AT: Readonly<Record<string, readonly [number, number]>> = {
  "București": [44.4268, 26.1025],
  "Cluj-Napoca": [46.7712, 23.6236],
  "Timișoara": [45.7489, 21.2087],
  "Iași": [47.1585, 27.6014],
  "Constanța": [44.1598, 28.6348],
  "Brașov": [45.6427, 25.5887],
  "Sibiu": [45.7983, 24.1256],
  "Craiova": [44.3302, 23.7949],
  "Oradea": [47.0465, 21.9189],
};

/** Distanța în linie dreaptă, în km. */
export function distanceKm(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b[0] - a[0]) / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

/** Ce fel de seară e evenimentul, dedus din durată și din genurile artiștilor. */
export function eventFormat(
  event: { startDate: string; endDate: string; lineup: readonly LineupEntry[] },
  catalog: Catalog,
): EventFormat {
  const genres = event.lineup.flatMap(({ artistId }) => catalog.get(artistId)?.genres ?? []);
  if (genres.includes("sport")) return "stadium";
  if (genres.some((genre) => genre === "standup" || genre === "theatre")) return "seated";
  if (event.endDate > event.startDate || event.lineup.length >= 6) return "festival";
  const electronic = genres.filter((genre) => ELECTRONIC.includes(genre)).length;
  return genres.length > 0 && electronic * 2 > genres.length ? "club" : "concert";
}

export interface EventFacts {
  format: EventFormat;
  lat: number;
  lng: number;
  price: { amount: number; currency: "RON" | "EUR" } | null;
}

/**
 * Scorul după răspunsurile practice. Un eveniment fără nicio legătură cu gusturile rămâne la 0:
 * felul serii sau prețul nu îl fac potrivit.
 */
export function fitEvent(
  score: number,
  facts: EventFacts,
  prefs: FanPrefs = {},
  city?: string,
): { score: number; notes: FitNote[] } {
  const notes: FitNote[] = [];
  if (score <= 0) return { score, notes };
  let change = 0;

  const { format } = facts;
  // Cine a bifat stand-up sau teatru a spus deja că merge în săli cu scaune; la fel muzica electronică și clubul.
  const implied =
    (format === "seated" && prefs.genres?.some((genre) => genre === "standup" || genre === "theatre")) ||
    (format === "club" && prefs.genres?.some((genre) => ELECTRONIC.includes(genre)));
  if (prefs.nights?.length && format !== "stadium" && !(implied && !prefs.nights.includes(format))) {
    const liked = prefs.nights.includes(format);
    change += liked ? FIT.night : FIT.otherNight;
    notes.push({ kind: liked ? "night" : "other-night", night: format });
  }

  const home = city ? CITY_AT[city] : undefined;
  if (home && (prefs.travel === "local" || prefs.travel === "near")) {
    const km = distanceKm(home, [facts.lat, facts.lng]);
    if (km > (prefs.travel === "local" ? FIT.localKm : FIT.nearKm)) {
      const points = prefs.travel === "local" ? FIT.farLocal : FIT.farNear;
      change += points;
      notes.push({ kind: "far", km, points });
    }
  }

  if (prefs.budget && facts.price) {
    const price = Math.round(facts.price.amount * (facts.price.currency === "EUR" ? EUR_IN_LEI : 1));
    if (price > prefs.budget) {
      const points = price > 2 * prefs.budget ? FIT.wayOverBudget : FIT.overBudget;
      change += points;
      notes.push({ kind: "budget", price, points });
    }
  }
  return { score: Math.max(0, Math.min(100, score + change)), notes };
}
