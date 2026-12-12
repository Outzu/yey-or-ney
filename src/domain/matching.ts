import type { Artist, Genre, LineupEntry, Taste } from "./types";

export type Verdict = "go" | "maybe" | "no";

export type Reason =
  | { kind: "frequent"; artist: string }
  | { kind: "listed"; artist: string }
  | { kind: "similar"; artist: string; to: string }
  | { kind: "genre"; genre: Genre }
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
): ArtistMatch {
  const own = taste[artist.id] ?? 0;
  if (own > 0) {
    return {
      artistId: artist.id,
      score: Math.round(70 + 30 * Math.min(1, own)),
      reason: { kind: own >= 0.5 ? "frequent" : "listed", artist: artist.name },
    };
  }

  let best: ArtistMatch = { artistId: artist.id, score: 0, reason: { kind: "none" } };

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

  return best;
}

export function matchEvent(
  lineup: readonly LineupEntry[],
  taste: Taste,
  catalog: Catalog,
): EventMatch {
  const genres = genreProfile(taste, catalog);
  const artists = [...new Set(lineup.map((entry) => entry.artistId))]
    .map((id) => {
      const artist = catalog.get(id);
      if (!artist) throw new Error(`Artist lipsă din catalog: ${id}`);
      return matchArtist(artist, taste, catalog, genres);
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
