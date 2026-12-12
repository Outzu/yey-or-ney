/*
 * Regulile feed-ului: limite de text, stele și punctele care se transformă în coduri de reducere.
 */

export const MAX_POST = 1000;
export const MAX_COMMENT = 400;
export const MIN_STARS = 1;
export const MAX_STARS = 5;
export const MAX_PHOTOS = 4;
/** Oricine are cont poate scrie, deci limităm câte postări și comentarii trimite la rând. */
export const WRITE_LIMIT = { count: 20, minutes: 10 } as const;

/** Când s-a scris postarea față de zilele evenimentului (toate datele în ora României). */
export function momentOf(day: string, event: { startDate: string; endDate: string }): 'before' | 'live' | 'after' {
  return day < event.startDate ? 'before' : day > event.endDate ? 'after' : 'live';
}

/** Stelele sunt opționale: fără ele e o postare, cu ele e o recenzie. */
export function parseStars(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null;
  return Number.isInteger(value) && (value as number) >= MIN_STARS && (value as number) <= MAX_STARS
    ? (value as number)
    : undefined;
}

export function parseText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text && text.length <= max ? text : undefined;
}

/**
 * Pentru ce primești puncte. Fiecare cheie se acordă o singură dată; recenzia, o dată pe eveniment și doar cu bilet,
 * deci punctele nu se pot strânge postând și ștergând.
 */
export const EARN = {
  photo: 20,
  taste: 30,
  city: 10,
  public: 20,
  review: 50,
} as const;
export type EarnKind = keyof typeof EARN;
export const PROFILE_STEPS = ['photo', 'taste', 'city', 'public'] as const satisfies readonly EarnKind[];

/** Ce poți lua pe puncte: un cod de reducere personal, folosibil o singură dată la orice eveniment. */
// Treapta mică se atinge doar din profil (80 de puncte), fără să aștepți un eveniment.
export const REWARDS = [
  { cost: 50, percent: 5 },
  { cost: 100, percent: 10 },
  { cost: 200, percent: 25 },
] as const;

export const rewardFor = (cost: number) => REWARDS.find((reward) => reward.cost === cost);

/** Codurile din puncte încep cu PCT-, ca să nu se confunde cu cele ale organizatorilor. */
export const REWARD_PREFIX = 'PCT-';
