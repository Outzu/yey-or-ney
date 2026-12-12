import { describe, expect, it } from "vitest";
import { ARTISTS } from "@/data/artists";
import { EVENTS } from "@/data/events";
import { DEMO_FANS } from "@/data/fans";
import { matchEvent } from "@/domain/matching";

const catalog = new Map(ARTISTS.map((artist) => [artist.id, artist]));

describe("datele seed", () => {
  it("au id-uri unice", () => {
    expect(catalog.size).toBe(ARTISTS.length);
    expect(new Set(EVENTS.map((e) => e.slug)).size).toBe(EVENTS.length);
  });

  it("au doar referințe valide", () => {
    const refs = [
      ...ARTISTS.flatMap((a) => a.similar),
      ...EVENTS.flatMap((e) => e.lineup.map((l) => l.artistId)),
      ...DEMO_FANS.flatMap((f) => Object.keys(f.taste)),
    ];
    expect(refs.filter((id) => !catalog.has(id))).toEqual([]);
  });

  it("nu pun artiști inventați la festivaluri reale sau ore neanunțate", () => {
    for (const event of EVENTS.filter((e) => !e.fictional)) {
      expect(event.sets).toEqual([]);
      expect(event.checkedAt).toBeTruthy();
      expect(event.lineup.some((l) => catalog.get(l.artistId)?.fictional)).toBe(false);
    }
  });

  it("nu au seturi suprapuse pe aceeași scenă", () => {
    for (const { sets } of EVENTS) {
      for (const a of sets) {
        expect(Date.parse(a.start)).toBeLessThan(Date.parse(a.end));
        for (const b of sets) {
          if (a === b || a.stage !== b.stage) continue;
          const clash = Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
          expect(clash).toBe(false);
        }
      }
    }
  });

  it("oferă fiecărui fan demo și evenimente GO, și NEY", () => {
    for (const fan of DEMO_FANS) {
      const verdicts = EVENTS.map((e) => matchEvent(e.lineup, fan.taste, catalog).verdict);
      expect(verdicts, fan.name).toContain("go");
      expect(verdicts, fan.name).toContain("no");
    }
  });
});
