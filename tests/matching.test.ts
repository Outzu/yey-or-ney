import { describe, expect, it } from "vitest";
import { genreProfile, matchArtist, matchEvent, verdictFor } from "@/domain/matching";
import type { Artist } from "@/domain/types";

const artist = (id: string, genres: Artist["genres"], similar: string[] = []): Artist => ({
  id, name: id.toUpperCase(), genres, similar,
});
const catalog = new Map(
  [
    artist("salam", ["manele"]),
    artist("guta", ["manele"], ["salam"]),
    artist("minune", ["manele"]),
    artist("kabel", ["techno"]),
    artist("volt", ["techno", "house"]),
    artist("trio", ["jazz"]),
  ].map((a) => [a.id, a]),
);
const get = (id: string) => catalog.get(id)!;
const lineup = (...ids: string[]) => ids.map((artistId) => ({ artistId }));

describe("verdictFor", () => {
  it.each([[100, "go"], [70, "go"], [69, "maybe"], [40, "maybe"], [39, "no"], [0, "no"]] as const)(
    "%i -> %s",
    (score, verdict) => expect(verdictFor(score)).toBe(verdict),
  );
});

describe("matchArtist", () => {
  it("dă 100 celui mai ascultat artist", () => {
    expect(matchArtist(get("salam"), { salam: 1 }, catalog)).toEqual({
      artistId: "salam", score: 100, reason: { kind: "frequent", artist: "SALAM" },
    });
  });

  it("nu spune „frecvent” despre un artist ascultat rar", () => {
    const match = matchArtist(get("salam"), { salam: 0.2 }, catalog);
    expect(match.reason.kind).toBe("listed");
    expect(match.score).toBe(76);
  });

  it("citește similaritatea în ambele sensuri", () => {
    expect(matchArtist(get("guta"), { salam: 1 }, catalog).score).toBe(80);
    expect(matchArtist(get("salam"), { guta: 1 }, catalog).score).toBe(80);
    expect(matchArtist(get("salam"), { guta: 1 }, catalog).reason).toEqual({
      kind: "similar", artist: "SALAM", to: "GUTA",
    });
  });

  it("folosește genul când nu există altă legătură", () => {
    expect(matchArtist(get("minune"), { salam: 1 }, catalog)).toMatchObject({
      score: 60, reason: { kind: "genre", genre: "manele" },
    });
  });

  it("nu spune „asculți des” despre un gen ascultat rar", () => {
    const match = matchArtist(get("trio"), { salam: 1, jazzist: 0.2 }, new Map([...catalog, ["jazzist", artist("jazzist", ["jazz"])]]));
    expect(match).toMatchObject({ score: 12, reason: { kind: "none" } });
  });

  it("dă 0 fără nicio legătură sau fără gusturi", () => {
    expect(matchArtist(get("trio"), { salam: 1 }, catalog)).toMatchObject({
      score: 0, reason: { kind: "none" },
    });
    expect(matchArtist(get("trio"), {}, catalog).score).toBe(0);
  });

  it("un favorit bate mereu un artist doar similar", () => {
    const taste = { salam: 1, trio: 0.01 };
    expect(matchArtist(get("trio"), taste, catalog).score).toBeGreaterThanOrEqual(70);
    expect(matchArtist(get("guta"), { salam: 1 }, catalog).score).toBeLessThanOrEqual(80);
  });
});

describe("genreProfile", () => {
  it("normalizează la genul dominant și ignoră artiști necunoscuți", () => {
    const profile = genreProfile({ kabel: 1, volt: 1, necunoscut: 1 }, catalog);
    expect(profile.get("techno")).toBe(1);
    expect(profile.get("house")).toBeCloseTo(1 / 3);
  });
});

describe("matchEvent", () => {
  it("ordonează artiștii și explică prin cel mai bun", () => {
    const match = matchEvent(lineup("trio", "salam", "guta"), { salam: 1 }, catalog);
    expect(match.artists.map((a) => a.artistId)).toEqual(["salam", "guta", "trio"]);
    expect(match.reason).toEqual({ kind: "frequent", artist: "SALAM" });
  });

  it("un favorit printre mulți necunoscuți dă MAYBE, nu GO", () => {
    const match = matchEvent(lineup("salam", "kabel", "volt", "trio"), { salam: 1 }, catalog);
    expect(match.verdict).toBe("maybe");
  });

  it("nu depinde de ordinea line-up-ului și ignoră duplicatele", () => {
    const taste = { salam: 1, kabel: 0.5 };
    const one = matchEvent(lineup("salam", "kabel", "trio"), taste, catalog);
    const two = matchEvent(lineup("trio", "salam", "kabel", "salam"), taste, catalog);
    expect(two).toEqual(one);
  });

  it("nu inventează un motiv pentru NEY", () => {
    const match = matchEvent(lineup("trio"), { salam: 1 }, catalog);
    expect(match).toMatchObject({ score: 0, verdict: "no", reason: { kind: "none" } });
  });

  it("suportă un line-up gol", () => {
    expect(matchEvent([], { salam: 1 }, catalog)).toMatchObject({ score: 0, verdict: "no" });
  });

  it("refuză un artist care lipsește din catalog", () => {
    expect(() => matchEvent(lineup("x"), {}, catalog)).toThrow(/x/);
  });
});
