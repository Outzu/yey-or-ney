import { genreShares } from './taste';
import type { Artist, Taste } from './types';

/**
 * Scorul grupului = 60% media scorurilor individuale + 40% scorul celui mai puțin mulțumit.
 * Media singură ar ascunde un prieten care detestă evenimentul; minimul îl trage în jos.
 */
export const AVERAGE_WEIGHT = 0.6;
export const LEAST_WEIGHT = 0.4;

export function groupScore(scores: readonly number[]): number {
  if (scores.length === 0) return 0;
  const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  return Math.round(AVERAGE_WEIGHT * average + LEAST_WEIGHT * Math.min(...scores));
}

/** Gustul de ansamblu al mai multor oameni: media pe fiecare artist. */
export function averageTaste(tastes: readonly Taste[]): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const taste of tastes) {
    for (const [id, weight] of Object.entries(taste)) sums[id] = (sums[id] ?? 0) + weight / tastes.length;
  }
  return sums;
}

/** Chimia cu un grup, 0–100: cât de mult seamănă genurile ascultate (similaritate cosinus). */
export function groupChemistry(
  mine: Taste,
  group: Taste,
  artists: ReadonlyMap<string, Artist>,
): number | null {
  const a = new Map(genreShares(mine, artists).map(({ genre, share }) => [genre, share]));
  const b = new Map(genreShares(group, artists).map(({ genre, share }) => [genre, share]));
  if (a.size === 0 || b.size === 0) return null;
  const length = (shares: Map<string, number>) => Math.hypot(...shares.values());
  let dot = 0;
  for (const [genre, share] of a) dot += share * (b.get(genre) ?? 0);
  return Math.round((100 * dot) / (length(a) * length(b)));
}

/** Coduri de invitație fără caractere ușor de confundat (0/O, 1/I/L). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

/** Acceptă codul scris cu litere mici, spații sau cratimă. */
export function normalizeCode(value: string): string | undefined {
  const code = value.toUpperCase().replace(/[\s-]/g, '');
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c))
    ? code
    : undefined;
}
