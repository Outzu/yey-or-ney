import { describe, expect, it } from "vitest";
import { buildPersonalPlan, groupByDay, type ScoredSet } from "@/domain/schedule";

const set = (artistId: string, from: string, to: string, score: number): ScoredSet => ({
  artistId, stage: "A", score,
  start: `2027-05-28T${from}:00+03:00`, end: `2027-05-28T${to}:00+03:00`,
});
const ids = (sets: ScoredSet[]) => sets.map((s) => s.artistId);

describe("buildPersonalPlan", () => {
  it("alege artistul cu scor mai mare la suprapunere și spune ce pierzi", () => {
    const plan = buildPersonalPlan([
      set("a", "18:00", "19:30", 60), set("b", "19:00", "20:00", 90),
    ]);
    expect(ids(plan.picks)).toEqual(["b"]);
    expect(plan.missed).toMatchObject([{ set: { artistId: "a" }, clashesWith: "b" }]);
  });

  it("acceptă seturi lipite", () => {
    const plan = buildPersonalPlan([
      set("b", "19:00", "20:00", 50), set("a", "18:00", "19:00", 50),
    ]);
    expect(ids(plan.picks)).toEqual(["a", "b"]);
    expect(plan.missed).toEqual([]);
  });

  it("găsește combinația optimă, nu doar cel mai bun set", () => {
    const plan = buildPersonalPlan([
      set("lung", "18:00", "22:00", 90),
      set("x", "18:00", "20:00", 80), set("y", "20:00", "22:00", 80),
    ]);
    expect(ids(plan.picks)).toEqual(["x", "y"]);
  });

  it("nu schimbă un artist adorat pe două seturi călduțe", () => {
    const plan = buildPersonalPlan([
      set("adorat", "18:00", "22:00", 100),
      set("x", "18:00", "20:00", 60), set("y", "20:00", "22:00", 60),
    ]);
    expect(ids(plan.picks)).toEqual(["adorat"]);
  });

  it("lasă afară artiștii sub prag", () => {
    expect(buildPersonalPlan([set("a", "18:00", "19:00", 39)])).toEqual({ picks: [], missed: [] });
  });

  it("nu produce niciodată suprapuneri și atinge optimul (comparat cu forța brută)", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const clash = (a: ScoredSet, b: ScoredSet) => a.start < b.end && b.start < a.end;
    const value = (sets: ScoredSet[]) => sets.reduce((sum, s) => sum + s.score ** 2, 0);
    for (let round = 0; round < 100; round++) {
      const sets = Array.from({ length: 8 }, (_, i) => {
        const from = 10 + rnd(10);
        return set(String(i), `${from}:00`, `${from + 1 + rnd(3)}:00`, 40 + rnd(61));
      });
      let optimum = 0;
      for (let mask = 0; mask < 1 << sets.length; mask++) {
        const chosen = sets.filter((_, i) => mask & (1 << i));
        if (chosen.every((a, i) => chosen.slice(i + 1).every((b) => !clash(a, b)))) {
          optimum = Math.max(optimum, value(chosen));
        }
      }
      const { picks, missed } = buildPersonalPlan(sets);
      expect(picks.every((a, i) => picks.slice(i + 1).every((b) => !clash(a, b)))).toBe(true);
      expect(value(picks)).toBe(optimum);
      expect(picks.length + missed.length).toBe(sets.length);
    }
  });
});

describe("groupByDay", () => {
  it("ține seturile de după miezul nopții la seara precedentă", () => {
    const late = { ...set("b", "01:00", "02:00", 50), start: "2027-05-29T01:00:00+03:00", end: "2027-05-29T02:00:00+03:00" };
    const days = groupByDay([late, set("a", "22:00", "23:00", 50)]);
    expect(days.map(([day, sets]) => [day, ids(sets)])).toEqual([["2027-05-28", ["a", "b"]]]);
  });
});
