/*
 * Regulile feed-ului: limite de text, stele și punctele care se transformă în coduri de reducere.
 */

import type { Question } from './taste';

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
 * Pentru ce primești puncte. Orice interacțiune aduce ceva, dar puțin și cu plafon, ca un cod de
 * reducere să ceară activitate adevărată, nu un șir de clicuri:
 *   - pașii de profil, chestionarul și primul grup se plătesc o singură dată în viața contului;
 *   - aprecierea și comentariul se plătesc o dată pe postare, niciodată la postările tale sau la cele demo;
 *   - postările, comentariile și aprecierile au plafon pe zi fiecare și un plafon comun (DAILY_CAP);
 *   - recenzia cu bilet e singura sumă mare: o dată pe eveniment, în afara plafonului, fiindcă cere un bilet plătit.
 * Socoteala (vezi tests/feed.test.ts): o singură dată 70 de puncte, apoi cel mult 15 pe zi (105 pe săptămână).
 * Primul cod de 5% (150) vine după cel puțin 6 zile pline, următoarele după câte 10; 10% = 20 de zile; 25% = 40.
 */
export const EARN = {
  photo: 10,
  taste: 10,
  city: 5,
  public: 10,
  team: 2,
  'ask-manele': 1,
  'ask-rock': 1,
  'ask-hiphop': 1,
  'ask-electronic': 1,
  'ask-pop': 1,
  'ask-jazz': 1,
  'ask-standup': 1,
  'ask-theatre': 1,
  favourites: 4,
  nights: 3,
  plans: 3,
  group: 10,
  join: 5,
  like: 1,
  comment: 2,
  post: 3,
  review: 40,
} as const;
export type EarnKind = keyof typeof EARN;
export const PROFILE_STEPS = ['photo', 'taste', 'city', 'public'] as const satisfies readonly EarnKind[];
/** Pașii chestionarului, în afară de artiști (care rămân „taste”, ca punctele vechi să nu se dubleze). */
export const QUIZ_STEPS = [
  'team', 'ask-manele', 'ask-rock', 'ask-hiphop', 'ask-electronic', 'ask-pop', 'ask-jazz', 'ask-standup', 'ask-theatre',
  'favourites', 'nights', 'plans',
] as const satisfies readonly (EarnKind | `ask-${Question}`)[];
/** O singură dată: primul grup creat și primul grup public în care intri. */
export const GROUP_STEPS = ['group', 'join'] as const satisfies readonly EarnKind[];
export const ONCE = [...PROFILE_STEPS, ...QUIZ_STEPS, ...GROUP_STEPS] as const;
export type OnceKind = (typeof ONCE)[number];
/** Cheia sub care se ține minte că s-a plătit; cele de profil păstrează numele vechi. */
export const onceKey = (kind: OnceKind) =>
  (PROFILE_STEPS as readonly string[]).includes(kind) ? `profile:${kind}` : `once:${kind}`;

/** Ce se repetă zilnic și cât se poate strânge din fiecare într-o zi (ora României). */
export const DAILY = { like: 5, comment: 6, post: 6 } as const satisfies Partial<Record<EarnKind, number>>;
export type DailyKind = keyof typeof DAILY;
/** Plafonul comun pe zi pentru tot ce e în DAILY. */
export const DAILY_CAP = 15;
/** Sub atâtea caractere, o postare sau un comentariu nu aduce puncte. */
export const MIN_PAID_TEXT = { post: 20, comment: 10 } as const;

/** Ce poți lua pe puncte: un cod de reducere personal, folosibil o singură dată la orice eveniment. */
export const REWARDS = [
  { cost: 150, percent: 5 },
  { cost: 300, percent: 10 },
  { cost: 600, percent: 25 },
] as const;

export const rewardFor = (cost: number) => REWARDS.find((reward) => reward.cost === cost);

/** Codurile din puncte încep cu PCT-, ca să nu se confunde cu cele ale organizatorilor. */
export const REWARD_PREFIX = 'PCT-';
