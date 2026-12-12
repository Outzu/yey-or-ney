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
