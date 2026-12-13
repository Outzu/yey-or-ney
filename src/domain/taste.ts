import { isTeam, type TeamId } from './teams';
import { fold } from './text';
import { GENRES, type Artist, type Genre, type Taste } from './types';

/** De la atâția artiști se plătesc punctele pentru artiști și are rost să întrebăm de favoriți. */
export const MIN_ARTISTS = 3;
export const MAX_ARTISTS = 60;
export const MAX_FAVOURITES = 3;

const FAVOURITE = 1;
/** Sub 0,5, ca explicația să spună „e printre artiștii tăi”, nu „asculți frecvent”. */
const PICKED = 0.45;

/**
 * Gusturile rezultate din interviu. Id-urile necunoscute sunt ignorate, iar
 * artiștii deja cunoscuți (de exemplu din Takeout) își păstrează ponderea.
 */
export function tasteFromInterview(
  picked: readonly string[],
  favourites: readonly string[],
  known: ReadonlySet<string>,
  current: Taste = {},
): Record<string, number> {
  const weightOf = (id: string) => {
    const weight = current[id];
    return weight !== undefined && weight < FAVOURITE ? weight : PICKED;
  };
  const loved = new Set(favourites.slice(0, MAX_FAVOURITES));
  return Object.fromEntries(
    [...new Set(picked)]
      .filter((id) => known.has(id))
      .slice(0, MAX_ARTISTS)
      .map((id) => [id, loved.has(id) ? FAVOURITE : weightOf(id)]),
  );
}

/** Genurile ascultate, de la cel mai prezent; 1 = primul. */
export function genreShares(
  taste: Taste,
  artists: ReadonlyMap<string, Artist>,
): { genre: Genre; share: number }[] {
  const totals = new Map<Genre, number>();
  for (const [id, weight] of Object.entries(taste)) {
    for (const genre of artists.get(id)?.genres ?? []) {
      totals.set(genre, (totals.get(genre) ?? 0) + weight);
    }
  }
  const max = Math.max(0, ...totals.values());
  return [...totals]
    .map(([genre, total]) => ({ genre, share: total / max }))
    .sort((a, b) => b.share - a.share);
}

/** Păstrează cel mai puternic semnal pentru fiecare artist. */
export function mergeTaste(a: Taste, b: Taste): Record<string, number> {
  const merged: Record<string, number> = { ...a };
  for (const [id, weight] of Object.entries(b)) merged[id] = Math.max(merged[id] ?? 0, weight);
  return merged;
}

/** Ce a făcut fanul pe platformă, legat de un eveniment. */
export type Interaction =
  | { kind: 'like' | 'unlike' | 'comment' | 'post' }
  | { kind: 'review'; stars: number };

/** Cât poate urca un artist doar din comportament: sub ce spune fanul cu gura lui (favoriții au 1). */
export const LEARNED_CAP = 0.6;
const LEARNED_ARTISTS = 12;
const STEP = { like: 0.04, unlike: -0.04, comment: 0.06, post: 0.06 } as const;
/** O recenzie de 4–5 stele ridică artiștii evenimentului, una de 1–2 stele îi coboară, 3 stele nu schimbă nimic. */
const REVIEW_STEP: Readonly<Record<number, number>> = { 1: -0.15, 2: -0.08, 3: 0, 4: 0.08, 5: 0.15 };

/**
 * Învățarea din interacțiuni: fiecare apreciere, comentariu, postare sau recenzie la un eveniment mișcă puțin
 * ponderea artiștilor din line-up-ul lui. Pașii sunt mici și plafonați, ca un singur gest să nu răstoarne gustul:
 * comportamentul nu trece de LEARNED_CAP și nu atinge niciodată un artist ales explicit ca favorit (pondere 1).
 * Întoarce același obiect dacă nu s-a schimbat nimic.
 */
export function learnTaste(taste: Taste, lineup: readonly string[], action: Interaction, known: (id: string) => boolean): Taste {
  const step = action.kind === 'review' ? (REVIEW_STEP[action.stars] ?? 0) : STEP[action.kind];
  const artists = [...new Set(lineup)].filter(known).slice(0, LEARNED_ARTISTS);
  if (!step || !artists.length) return taste;
  const next: Record<string, number> = { ...taste };
  let changed = false;
  for (const id of artists) {
    const old = next[id] ?? 0;
    if (old >= 1 || (step > 0 && old >= LEARNED_CAP)) continue;
    const value = Math.round(Math.max(0, step > 0 ? Math.min(LEARNED_CAP, old + step) : old + step) * 100) / 100;
    if (value === old) continue;
    changed = true;
    if (value > 0) next[id] = value;
    else delete next[id];
  }
  return changed ? next : taste;
}

/** Canalele generate automat de YouTube se numesc „Artist - Topic”. */
const withoutTopic = (channel: string) => channel.replace(/ - Topic$/, '').trim();

/**
 * Numără redările pe artist din watch-history.json (Google Takeout). Rulează în
 * browser: istoricul rămâne la utilizator, iar serverul primește doar totalurile.
 */
export function countTakeoutPlays(history: unknown): Record<string, number> {
  if (!Array.isArray(history)) throw new Error('not-a-history');
  const counts = new Map<string, number>();
  for (const entry of history as { header?: unknown; subtitles?: { name?: unknown }[] }[]) {
    if (entry?.header !== 'YouTube Music') continue;
    const name = Array.isArray(entry.subtitles) ? entry.subtitles[0]?.name : undefined;
    if (typeof name !== 'string') continue;
    const artist = withoutTopic(name);
    if (artist) counts.set(artist, (counts.get(artist) ?? 0) + 1);
  }
  // Serverul nu are nevoie de artiștii ascultați o dată, din întâmplare.
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 500);
  return Object.fromEntries(top);
}

const normalise = (name: string) =>
  fold(name)
    .replace(/\b(official|vevo)\b|vevo$/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');

export interface LikedVideo {
  title: string;
  channel: string;
  /** Categoria YouTube; „10” este muzica. */
  category: string;
}

/**
 * Artiștii din catalog recunoscuți în abonamente și în clipurile apreciate,
 * întâi cei mai des întâlniți. Casele de discuri publică pentru mulți artiști,
 * deci la muzică citim și numele dinaintea liniuței din titlu.
 */
export function artistsFromYouTube(
  channels: readonly string[],
  liked: readonly LikedVideo[],
  artists: Iterable<Artist>,
): string[] {
  const names = [...channels];
  for (const { title, channel, category } of liked) {
    if (category !== '10') continue;
    const performers = title.includes(' - ') ? title.split(' - ')[0]! : '';
    const each = performers.split(/,|&|\/| x | feat\.? | ft\.? /i).map((name) => name.trim());
    names.push(...new Set([withoutTopic(channel), performers, ...each]));
  }
  const counts = new Map<string, number>();
  for (const name of names.map(withoutTopic)) counts.set(name, (counts.get(name) ?? 0) + 1);
  const taste = tasteFromPlays(Object.fromEntries(counts), artists);
  return Object.keys(taste).sort((a, b) => taste[b]! - taste[a]!).slice(0, MAX_ARTISTS);
}

/** Leagă numele din istoric de catalog. 1 = artistul cel mai ascultat dintre cei găsiți. */
export function tasteFromPlays(
  counts: Readonly<Record<string, number>>,
  artists: Iterable<Artist>,
): Record<string, number> {
  const byName = new Map<string, string>();
  for (const artist of artists) if (!artist.fictional) byName.set(normalise(artist.name), artist.id);
  const plays = new Map<string, number>();
  for (const [name, count] of Object.entries(counts)) {
    const id = byName.get(normalise(name));
    if (id && Number.isFinite(count) && count > 0) plays.set(id, (plays.get(id) ?? 0) + count);
  }
  const max = Math.max(0, ...plays.values());
  return Object.fromEntries(
    [...plays].map(([id, count]) => [id, Math.max(0.05, Math.round((count / max) * 100) / 100)]),
  );
}

/*
 * Ce mai spune fanul în chestionar, pe lângă artiști. Fiecare răspuns e folosit în scor
 * (vezi fitEvent și matchArtist din matching.ts); nu cerem nimic doar ca să avem.
 */
export const NIGHTS = ['festival', 'club', 'concert', 'seated'] as const;
export type Night = (typeof NIGHTS)[number];
/** local = doar în orașul meu, near = până la câteva ore de drum, far = oriunde. */
export const TRAVEL = ['local', 'near', 'far'] as const;
export type Travel = (typeof TRAVEL)[number];
/** Cât dă cel mult pe un bilet, în lei; 0 = nu contează. */
export const BUDGETS = [100, 250, 500, 0] as const;

/**
 * Întrebările cu da și nu. „Da” bifează genurile rămase alese, „Nu” le refuză pe toate.
 * Sub fiecare „da” se propun artiștii al căror gen principal (primul) e printre ele.
 */
export const QUESTIONS = {
  manele: ['manele'],
  rock: ['rock', 'metal', 'indie'],
  hiphop: ['hiphop', 'trap'],
  electronic: ['edm', 'house', 'techno', 'dnb'],
  pop: ['pop'],
  jazz: ['jazz', 'soul', 'folk'],
  standup: ['standup'],
  theatre: ['theatre'],
} as const satisfies Record<string, readonly Genre[]>;
export type Question = keyof typeof QUESTIONS;
export const QUESTION_IDS = Object.keys(QUESTIONS) as Question[];

/** S-a răspuns la întrebare, cu da sau cu nu. */
export const hasAnswered = (question: Question, prefs: FanPrefs = {}) =>
  QUESTIONS[question].some((genre) => prefs.genres?.includes(genre) || prefs.refused?.includes(genre));

/** Știm destul ca scorurile să însemne ceva. */
export const knowsFan = (taste: Taste, prefs: FanPrefs = {}) =>
  Object.keys(taste).length > 0 || !!prefs.genres?.length || isTeam(prefs.team);

/** A trecut prin chestionar, chiar dacă a răspuns numai cu nu. */
export const tookQuiz = (taste: Taste, prefs: FanPrefs = {}) =>
  knowsFan(taste, prefs) || !!prefs.refused?.length || prefs.team !== undefined;

export interface FanPrefs {
  genres?: Genre[];
  /** Genurile la care a răspuns „nu”. */
  refused?: Genre[];
  /** Echipa favorită; none = a spus că nu ține cu niciuna. */
  team?: TeamId | 'none';
  nights?: Night[];
  travel?: Travel;
  budget?: number;
}

const subset = <T extends string>(value: unknown, known: readonly T[]): T[] | undefined =>
  Array.isArray(value) && value.length <= known.length && value.every((item) => known.includes(item))
    ? known.filter((item) => value.includes(item))
    : undefined;

/** Doar câmpurile trimise, validate; undefined dacă ceva e greșit sau nu s-a trimis nimic. */
export function parsePrefs(body: unknown): FanPrefs | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined;
  const { genres, refused, team, nights, travel, budget } = body as Record<string, unknown>;
  const prefs: FanPrefs = {};
  if (genres !== undefined) {
    const parsed = subset(genres, GENRES);
    if (!parsed) return undefined;
    prefs.genres = parsed;
  }
  if (refused !== undefined) {
    const parsed = subset(refused, GENRES);
    if (!parsed) return undefined;
    // Același gen nu poate fi și plăcut, și refuzat.
    if (parsed.some((genre) => prefs.genres?.includes(genre))) return undefined;
    prefs.refused = parsed;
  }
  if (team !== undefined) {
    if (team !== 'none' && !isTeam(team)) return undefined;
    prefs.team = team;
  }
  if (nights !== undefined) {
    const parsed = subset(nights, NIGHTS);
    if (!parsed) return undefined;
    prefs.nights = parsed;
  }
  if (travel !== undefined) {
    const parsed = TRAVEL.find((known) => known === travel);
    if (!parsed) return undefined;
    prefs.travel = parsed;
  }
  if (budget !== undefined) {
    const parsed = BUDGETS.find((known) => known === budget);
    if (parsed === undefined) return undefined;
    prefs.budget = parsed;
  }
  return Object.keys(prefs).length ? prefs : undefined;
}
