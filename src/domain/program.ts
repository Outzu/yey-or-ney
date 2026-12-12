import { matchArtist, MAYBE_THRESHOLD, type Catalog } from './matching';

/*
 * Programul unui eveniment, așa cum îl mută organizatorul. Orele sunt cele de pe afiș
 * („2027-05-28T18:00”), fără fus orar, ca mutările să fie simple adunări de minute.
 */
export interface ProgramSet {
  id: string;
  artistId: string;
  stage: string;
  start: string;
  end: string;
}

/** Pauza minimă dintre două seturi pe aceeași scenă, când programul de plecare nu are una mai scurtă. */
export const CHANGEOVER = 15;
const SIX_HOURS = 6 * 60;

export const toMinutes = (local: string) => Date.parse(`${local}:00Z`) / 60_000;
export const toLocal = (minutes: number) => new Date(minutes * 60_000).toISOString().slice(0, 16);

const ZONE = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

/** Ora din România, ca „2027-05-28T18:00”. */
export const wallClock = (time: number) => ZONE.format(time).replace(' ', 'T');

const instants = new Map<string, number | undefined>();

/**
 * Minutul real (UTC) al unei ore de pe afiș. undefined pentru o oră care nu există: în noaptea trecerii la
 * ora de vară, ceasul sare de la 03:00 la 04:00. Toamna, ora care se repetă înseamnă prima ei apariție.
 */
export function toInstant(local: string): number | undefined {
  if (instants.has(local)) return instants.get(local);
  const wall = toMinutes(local);
  const instant = [180, 120].map((offset) => wall - offset).find((at) => wallClock(at * 60_000) === local);
  if (instants.size > 20_000) instants.clear();
  instants.set(local, instant);
  return instant;
}

export const isLocalTime = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)
  && Number.isFinite(toMinutes(value)) && toLocal(toMinutes(value)) === value && toInstant(value) !== undefined;

const at = (local: string) => toInstant(local) ?? NaN;
/** Durata reală, în minute: în nopțile cu schimbare de oră diferă de scăderea orelor de pe afiș. */
export const realMinutes = (set: Pick<ProgramSet, 'start' | 'end'>) => at(set.end) - at(set.start);
const length = realMinutes;
const wallLength = (set: ProgramSet) => toMinutes(set.end) - toMinutes(set.start);
const byStart = (a: ProgramSet, b: ProgramSet) => a.start.localeCompare(b.start);

/** Ziua de festival: un set de la 02:00 ține de seara precedentă. */
export const programDay = (set: Pick<ProgramSet, 'start'>) =>
  toLocal(toMinutes(set.start) - SIX_HOURS).slice(0, 10);

export const sharedMinutes = (a: ProgramSet, b: ProgramSet) =>
  Math.max(0, Math.min(at(a.end), at(b.end)) - Math.max(at(a.start), at(b.start)));

/** Programul se poate ține: fiecare set are durată, iar o scenă și un artist fac un singur lucru odată. */
export function isPlayable(sets: readonly ProgramSet[]): boolean {
  return sets.every((a, i) =>
    length(a) > 0 && sets.slice(i + 1).every((b) =>
      sharedMinutes(a, b) === 0 || (a.stage !== b.stage && a.artistId !== b.artistId)));
}

export type ProposalError = 'sets' | 'length' | 'fixed' | 'stage' | 'window' | 'changeover' | 'overlap';

function group<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

/** Cea mai scurtă pauză acceptată pe o scenă, într-o zi: 15 minute sau cât avea deja, dacă avea mai puțin. */
function changeover(sets: readonly ProgramSet[]): number {
  const sorted = [...sets].sort(byStart);
  return sorted.slice(1).reduce((gap, set, i) =>
    Math.min(gap, toMinutes(set.start) - toMinutes(sorted[i]!.end)), CHANGEOVER);
}

/**
 * Verifică o propunere, oricine ar fi făcut-o. Aceleași seturi, la fel de lungi, în aceeași zi și între
 * aceleași ore, pe scenele existente; cele fixate rămân pe loc. `now` (ora locală) apără un eveniment în
 * desfășurare: ce a început nu se mai mută și nimic nu se mută în trecut. undefined = propunerea e bună.
 */
export function checkProposal(
  original: readonly ProgramSet[],
  proposed: readonly ProgramSet[],
  fixed: ReadonlySet<string>,
  now = '',
): ProposalError | undefined {
  const after = new Map(proposed.map((set) => [set.id, set]));
  if (after.size !== proposed.length || proposed.length !== original.length) return 'sets';
  for (const before of original) {
    const set = after.get(before.id);
    if (!set || set.artistId !== before.artistId || !isLocalTime(set.start) || !isLocalTime(set.end)) return 'sets';
    if (length(set) !== length(before)) return 'length';
    const moved = set.start !== before.start || set.stage !== before.stage;
    if (moved && (fixed.has(set.id) || before.start <= now || set.start <= now)) return 'fixed';
  }
  if (!isPlayable(proposed)) return 'overlap';
  const days = group(proposed, programDay);
  for (const [day, sets] of group(original, programDay)) {
    const moved = days.get(day) ?? [];
    if (moved.length !== sets.length || moved.some((set) => programDay(original.find((o) => o.id === set.id)!) !== day)) return 'window';
    const from = Math.min(...sets.map((set) => toMinutes(set.start)));
    const to = Math.max(...sets.map((set) => toMinutes(set.end)));
    if (moved.some((set) => toMinutes(set.start) < from || toMinutes(set.end) > to)) return 'window';
    const stages = group(sets, (set) => set.stage);
    for (const [stage, list] of group(moved, (set) => set.stage)) {
      const before = stages.get(stage);
      if (!before) return 'stage';
      if (changeover(list) < changeover(before)) return 'changeover';
    }
  }
  return undefined;
}

/** Cât public au în comun doi artiști, 0–100: cât i-ar plăcea unul cuiva care îl ascultă doar pe celălalt. */
export function commonAudience(a: string, b: string, catalog: Catalog): number {
  const [first, second] = [catalog.get(a), catalog.get(b)];
  if (!first || !second) return 0;
  const score = Math.max(
    matchArtist(second, { [a]: 1 }, catalog).score,
    matchArtist(first, { [b]: 1 }, catalog).score,
  );
  return score >= MAYBE_THRESHOLD ? score : 0;
}

export interface Clash {
  a: string;
  b: string;
  minutes: number;
  /** Publicul comun, 0–100. */
  common: number;
}

/** Seturile care se suprapun și își împart publicul, de la cea mai grea alegere la cea mai ușoară. */
export function clashes(sets: readonly ProgramSet[], catalog: Catalog): Clash[] {
  return sets
    .flatMap((a, i) => sets.slice(i + 1).flatMap((b) => {
      const minutes = sharedMinutes(a, b);
      const common = minutes && commonAudience(a.artistId, b.artistId, catalog);
      return common ? [{ a: a.id, b: b.id, minutes, common }] : [];
    }))
    .sort((x, y) => y.minutes * y.common - x.minutes * x.common);
}

/** Minute de suprapunere, cântărite cu publicul comun. Mai mic e mai bine. */
export const clashScore = (list: readonly Clash[]) =>
  Math.round(list.reduce((sum, clash) => sum + (clash.minutes * clash.common) / 100, 0));

/** Ultimul set al fiecărei scene, în fiecare zi: de obicei capul de afiș, deci nu îl mutăm nerugați. */
export const closers = (sets: readonly ProgramSet[]): string[] =>
  [...group(sets, (set) => `${programDay(set)} ${set.stage}`).values()].map((list) => [...list].sort(byStart).at(-1)!.id);

/** Așază seturile unei scene unul după altul, cu pauzele de la aceleași poziții ca în programul inițial. */
function relay(order: readonly ProgramSet[], original: readonly ProgramSet[], stage: string): ProgramSet[] {
  const before = [...original].sort(byStart);
  const gap = changeover(before);
  let at = toMinutes(before[0]!.start);
  return order.map((set, i) => {
    const start = at;
    const next = before[i + 1];
    at = start + wallLength(set) + (next ? toMinutes(next.start) - toMinutes(before[i]!.end) : gap);
    return { ...set, stage, start: toLocal(start), end: toLocal(start + wallLength(set)) };
  });
}

/** Cât are voie să caute optimizarea. Rulează pe firul serverului, deci nu poate ține cât vrea programul. */
export const OPTIMIZE_MS = 200;

/** Același scor ca `clashScore(clashes(...))`, dar cu publicul comun calculat o singură dată pe pereche. */
function scorer(catalog: Catalog) {
  const audience = new Map<string, number>();
  const common = (a: string, b: string) => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    let value = audience.get(key);
    if (value === undefined) audience.set(key, (value = commonAudience(a, b, catalog)));
    return value;
  };
  return (sets: readonly ProgramSet[]) => {
    const times = sets.map((set) => [toMinutes(set.start), toMinutes(set.end)] as const);
    let sum = 0;
    for (let i = 0; i < sets.length; i++) {
      for (let j = i + 1; j < sets.length; j++) {
        const minutes = Math.min(times[i]![1], times[j]![1]) - Math.max(times[i]![0], times[j]![0]);
        if (minutes > 0) sum += (minutes * common(sets[i]!.artistId, sets[j]!.artistId)) / 100;
      }
    }
    return Math.round(sum);
  };
}

/**
 * Caută un program cu mai puține alegeri grele: schimbă două seturi între ele sau mută unul pe altă
 * poziție, cât timp scorul scade și cât are timp. Nu promite optimul, dar nu iese niciodată din regulile
 * de mai sus: dacă rezultatul întreg nu trece verificarea, rămâne programul inițial.
 */
export function optimizeProgram(
  original: readonly ProgramSet[],
  fixed: ReadonlySet<string>,
  catalog: Catalog,
  now = '',
  budgetMs = OPTIMIZE_MS,
  clock: () => number = Date.now,
): ProgramSet[] {
  const deadline = clock() + budgetMs;
  const late = () => clock() > deadline;
  const scoreOf = scorer(catalog);
  const result: ProgramSet[] = [];
  for (const sets of group(original, programDay).values()) {
    const stages = [...group(sets, (set) => set.stage)].map(([stage, list]) => ({ stage, list: [...list].sort(byStart) }));
    const place = (orders: ProgramSet[][]) =>
      orders.flatMap((order, i) => relay(order, stages[i]!.list, stages[i]!.stage));

    let orders = stages.map(({ list }) => list);
    let best = [...sets];
    let score = scoreOf(best);
    for (let round = 0; round < 40 && score > 0 && !late(); round++) {
      let found: { orders: ProgramSet[][]; sets: ProgramSet[]; score: number } | undefined;
      const consider = (candidate: ProgramSet[][]) => {
        if (candidate.some((order) => order.length === 0)) return;
        const placed = place(candidate);
        const value = scoreOf(placed);
        if (value < (found?.score ?? score) && !checkProposal(sets, placed, fixed, now)) found = { orders: candidate, sets: placed, score: value };
      };
      const slots = orders.flatMap((order, stage) => order.map((set, i) => ({ stage, i, set })));
      for (const [n, from] of slots.entries()) {
        if (fixed.has(from.set.id)) continue;
        if (late()) break;
        for (const to of slots.slice(n + 1)) {
          if (fixed.has(to.set.id)) continue;
          const swapped = orders.map((order) => [...order]);
          swapped[from.stage]![from.i] = to.set;
          swapped[to.stage]![to.i] = from.set;
          consider(swapped);
        }
        for (let stage = 0; stage < orders.length; stage++) {
          for (let i = 0; i <= orders[stage]!.length; i++) {
            const moved = orders.map((order) => order.filter((set) => set !== from.set));
            moved[stage]!.splice(i, 0, from.set);
            consider(moved);
          }
        }
      }
      if (!found) break;
      ({ orders, sets: best, score } = found);
    }
    result.push(...best);
  }
  // Zilele se caută separat, dar o noapte lungă poate ajunge peste dimineața următoare.
  return checkProposal(original, result, fixed, now) ? [...original].sort(byStart) : result.sort(byStart);
}
