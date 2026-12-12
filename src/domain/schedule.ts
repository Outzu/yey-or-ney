import type { StageSet } from "./types";
import { MAYBE_THRESHOLD } from "./matching";

export interface ScoredSet extends StageSet {
  score: number;
}

export interface PersonalPlan {
  picks: ScoredSet[];
  /** Artiști care îți plac, dar se suprapun cu unii care îți plac mai mult. */
  missed: { set: ScoredSet; clashesWith: string }[];
}

const overlaps = (a: StageSet, b: StageSet) =>
  Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);

/**
 * Alege seturile fără suprapuneri care aduc cea mai mare potrivire totală
 * (weighted interval scheduling). Scorul se ridică la pătrat, ca un artist
 * adorat să nu fie înlocuit de două seturi călduțe.
 */
export function buildPersonalPlan(
  sets: readonly ScoredSet[],
  minScore = MAYBE_THRESHOLD,
): PersonalPlan {
  const candidates = sets
    .filter((set) => set.score >= minScore)
    .sort((a, b) => Date.parse(a.end) - Date.parse(b.end));

  // best[i] = cea mai bună valoare folosind doar primele i seturi
  const best: number[] = [0];
  const previous: number[] = [];
  candidates.forEach((set, i) => {
    let p = i;
    while (p > 0 && Date.parse(candidates[p - 1]!.end) > Date.parse(set.start)) p--;
    previous.push(p);
    best.push(Math.max(best[i]!, best[p]! + set.score ** 2));
  });

  const picks: ScoredSet[] = [];
  let i = candidates.length;
  while (i > 0) {
    if (best[i] === best[i - 1]) {
      i--;
    } else {
      picks.push(candidates[i - 1]!);
      i = previous[i - 1]!;
    }
  }
  picks.reverse();

  const missed = candidates
    .filter((set) => !picks.includes(set))
    .flatMap((set) => {
      const clash = picks.find((pick) => overlaps(pick, set));
      return clash ? [{ set, clashesWith: clash.artistId }] : [];
    });

  return { picks, missed };
}

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** Grupează pe zile de festival: un set de la 02:00 ține de seara precedentă. */
export function groupByDay<T extends StageSet>(sets: readonly T[]): [string, T[]][] {
  const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" });
  const days = new Map<string, T[]>();
  for (const set of [...sets].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))) {
    const day = dayFormat.format(Date.parse(set.start) - SIX_HOURS);
    const list = days.get(day);
    if (list) list.push(set);
    else days.set(day, [set]);
  }
  return [...days];
}
