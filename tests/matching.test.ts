import { describe, expect, it } from "vitest";
import {
  CITY_AT, distanceKm, eventFormat, FIT, fitEvent, genreProfile, matchArtist, matchEvent, verdictFor,
} from "@/domain/matching";
import { ARTISTS } from "@/data/artists";
import { parsePrefs, QUESTION_IDS, QUESTIONS } from "@/domain/taste";
import { TEAM_IDS } from "@/domain/teams";
import { GENRES } from "@/domain/types";
import { CITIES } from "@/domain/types";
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

describe("genurile bifate în chestionar", () => {
  it("ridică un artist necunoscut din genul bifat la MAYBE și spune de ce", () => {
    expect(matchArtist(get("trio"), {}, catalog, undefined, ["jazz"])).toEqual({
      artistId: "trio", score: 45, reason: { kind: "chosen", genre: "jazz" },
    });
    // E de ajuns un gen bifat din cele ale artistului.
    expect(matchArtist(get("volt"), {}, catalog, undefined, ["house"])).toMatchObject({
      score: 45, reason: { kind: "chosen", genre: "house" },
    });
  });

  it("nu schimbă nimic pentru alte genuri și nici fără bife", () => {
    expect(matchArtist(get("trio"), {}, catalog, undefined, ["techno"]).score).toBe(0);
    expect(matchArtist(get("trio"), { salam: 1 }, catalog, undefined, [])).toEqual(
      matchArtist(get("trio"), { salam: 1 }, catalog),
    );
  });

  it("nu coboară un semnal mai puternic din ascultări", () => {
    // Artist ales, artist similar și gen ascultat des rămân cum erau.
    expect(matchArtist(get("salam"), { salam: 1 }, catalog, undefined, ["manele"]).score).toBe(100);
    expect(matchArtist(get("guta"), { salam: 1 }, catalog, undefined, ["manele"])).toMatchObject({
      score: 80, reason: { kind: "similar" },
    });
    expect(matchArtist(get("minune"), { salam: 1 }, catalog, undefined, ["manele"])).toMatchObject({
      score: 60, reason: { kind: "genre", genre: "manele" },
    });
  });

  it("ridică evenimentul chiar fără niciun artist ales", () => {
    expect(matchEvent(lineup("kabel", "volt"), {}, catalog).verdict).toBe("no");
    const match = matchEvent(lineup("kabel", "volt"), {}, catalog, { genres: ["techno"] });
    expect(match).toMatchObject({ score: 45, verdict: "maybe", reason: { kind: "chosen", genre: "techno" } });
    // Un gen bifat nu ajunge singur la GO: pentru asta e nevoie de artiști.
    expect(matchEvent(lineup("kabel"), {}, catalog, { genres: ["techno"] }).verdict).toBe("maybe");
  });
});

describe("genurile refuzate", () => {
  it("scot artiștii genului din recomandări, dar nu și pe cei aleși", () => {
    const refused = ["manele"] as const;
    // Fără refuz, Guță ar avea 80 pentru că seamănă cu Salam.
    expect(matchArtist(get("guta"), { salam: 1 }, catalog, undefined, [], refused)).toEqual({
      artistId: "guta", score: 0, reason: { kind: "none" },
    });
    expect(matchArtist(get("salam"), { salam: 1 }, catalog, undefined, [], refused).score).toBe(100);
  });
  it("se uită la genul principal, nu la toate", () => {
    // Volt e întâi techno, apoi house.
    expect(matchArtist(get("volt"), {}, catalog, undefined, ["techno"], ["house"]).score).toBe(45);
    expect(matchArtist(get("volt"), {}, catalog, undefined, ["house"], ["techno"]).score).toBe(0);
  });
});

describe("echipa favorită", () => {
  const teams = new Map([...catalog, ...["fcsb", "cfr-cluj", "voluntari"].map((id) => [id, artist(id, ["sport"])] as const)]);
  it("duce la GO meciurile ei, iar pe celelalte la MAYBE", () => {
    expect(matchEvent(lineup("fcsb", "cfr-cluj"), {}, teams, { team: "fcsb" })).toMatchObject({
      verdict: "go", reason: { kind: "team", artist: "FCSB" },
    });
    expect(matchEvent(lineup("cfr-cluj", "voluntari"), {}, teams, { team: "fcsb" }).verdict).toBe("maybe");
    expect(matchEvent(lineup("fcsb", "cfr-cluj"), {}, teams, { team: "none" }).score).toBe(0);
  });
  it("nu schimbă scorurile la muzică", () => {
    const taste = { salam: 0.45 };
    expect(matchEvent(lineup("minune", "trio"), taste, teams, { team: "fcsb" })).toEqual(
      matchEvent(lineup("minune", "trio"), taste, teams),
    );
  });
});

describe("catalogul chestionarului", () => {
  it("are toate echipele, la sport", () => {
    for (const id of TEAM_IDS) expect(ARTISTS.find((known) => known.id === id)?.genres, id).toEqual(["sport"]);
    expect(TEAM_IDS).toHaveLength(16);
  });
  it("are artiști la fiecare întrebare și nu pune un gen la două întrebări", () => {
    for (const id of QUESTION_IDS) {
      const genres: readonly string[] = QUESTIONS[id];
      expect(ARTISTS.filter((known) => !known.fictional && genres.includes(known.genres[0]!)).length, id).toBeGreaterThanOrEqual(3);
    }
    const all = QUESTION_IDS.flatMap((id) => [...QUESTIONS[id]]);
    expect(new Set([...all, "sport"])).toEqual(new Set(GENRES));
    expect(all).toHaveLength(GENRES.length - 1);
  });
});

describe("eventFormat", () => {
  const more = new Map([
    ...catalog,
    ...[artist("comic", ["standup"]), artist("actor", ["theatre"]), artist("echipa", ["sport"]), artist("pop1", ["pop"])]
      .map((a) => [a.id, a] as const),
  ]);
  const event = (ids: string[], days = 1) => ({
    startDate: "2027-06-01", endDate: days > 1 ? "2027-06-03" : "2027-06-01", lineup: lineup(...ids),
  });
  it.each([
    [["echipa"], 1, "stadium"],
    [["comic"], 1, "seated"],
    [["actor", "pop1"], 1, "seated"],
    [["pop1", "salam"], 3, "festival"],
    [["pop1", "salam", "guta", "minune", "trio", "kabel"], 1, "festival"],
    [["kabel", "volt"], 1, "club"],
    [["kabel", "salam"], 1, "concert"],
    [["salam"], 1, "concert"],
    [[], 1, "concert"],
  ] as const)("%j pe %i zile -> %s", (ids, days, format) => {
    expect(eventFormat(event([...ids], days), more)).toBe(format);
  });
});

describe("fitEvent", () => {
  // Cluj-Napoca; din București sunt vreo 320 km, din Sibiu vreo 110.
  const cluj = { format: "concert" as const, lat: 46.77, lng: 23.62, price: { amount: 200, currency: "RON" as const } };

  it("fără răspunsuri nu schimbă nimic", () => {
    expect(fitEvent(72, cluj)).toEqual({ score: 72, notes: [] });
    expect(fitEvent(72, cluj, {}, "București")).toEqual({ score: 72, notes: [] });
    // Fără oraș nu putem socoti drumul.
    expect(fitEvent(72, cluj, { travel: "local" })).toEqual({ score: 72, notes: [] });
  });

  it("felul serii: câteva puncte în plus sau în minus, cu explicație", () => {
    expect(fitEvent(66, cluj, { nights: ["concert", "club"] })).toEqual({
      score: 66 + FIT.night, notes: [{ kind: "night", night: "concert" }],
    });
    expect(fitEvent(72, cluj, { nights: ["festival"] })).toEqual({
      score: 72 + FIT.otherNight, notes: [{ kind: "other-night", night: "concert" }],
    });
    // Un gen bifat spune deja că felul acela de seară e în regulă, deci nu se scade nimic.
    const seated = { ...cluj, format: "seated" as const };
    expect(fitEvent(45, seated, { nights: ["club"] }).score).toBe(45 + FIT.otherNight);
    expect(fitEvent(45, seated, { nights: ["club"], genres: ["theatre"] })).toEqual({ score: 45, notes: [] });
    expect(fitEvent(45, { ...cluj, format: "club" }, { nights: ["festival"], genres: ["techno"] })).toEqual({ score: 45, notes: [] });
    expect(fitEvent(45, seated, { nights: ["seated"], genres: ["standup"] }).score).toBe(45 + FIT.night);
    // Un gen bifat rămâne MAYBE chiar și la alt fel de seară.
    expect(verdictFor(fitEvent(45, cluj, { nights: ["festival"] }).score)).toBe("maybe");
    // Meciurile nu sunt printre variante, deci nu sunt nici răsplătite, nici taxate.
    expect(fitEvent(72, { ...cluj, format: "stadium" }, { nights: ["festival"] })).toEqual({ score: 72, notes: [] });
  });

  it("drumul: scade doar peste distanța pe care ai spus că o faci", () => {
    expect(distanceKm(CITY_AT["București"]!, [cluj.lat, cluj.lng])).toBeGreaterThan(FIT.nearKm);
    expect(distanceKm(CITY_AT["Sibiu"]!, [cluj.lat, cluj.lng])).toBeLessThan(FIT.nearKm);
    expect(fitEvent(80, cluj, { travel: "local" }, "Cluj-Napoca")).toEqual({ score: 80, notes: [] });
    expect(fitEvent(80, cluj, { travel: "local" }, "Sibiu")).toMatchObject({
      score: 80 + FIT.farLocal, notes: [{ kind: "far", points: FIT.farLocal }],
    });
    expect(fitEvent(80, cluj, { travel: "near" }, "Sibiu")).toEqual({ score: 80, notes: [] });
    expect(fitEvent(80, cluj, { travel: "near" }, "București")).toMatchObject({
      score: 80 + FIT.farNear, notes: [{ kind: "far", points: FIT.farNear }],
    });
    expect(fitEvent(80, cluj, { travel: "far" }, "București")).toEqual({ score: 80, notes: [] });
  });

  it("bugetul: compară în lei și taxează mai tare biletele de peste două ori mai scumpe", () => {
    expect(fitEvent(80, cluj, { budget: 250 })).toEqual({ score: 80, notes: [] });
    expect(fitEvent(80, cluj, { budget: 0 })).toEqual({ score: 80, notes: [] });
    expect(fitEvent(80, cluj, { budget: 100 })).toEqual({
      score: 80 + FIT.overBudget, notes: [{ kind: "budget", price: 200, points: FIT.overBudget }],
    });
    expect(fitEvent(80, { ...cluj, price: { amount: 60, currency: "EUR" } }, { budget: 100 })).toEqual({
      score: 80 + FIT.wayOverBudget, notes: [{ kind: "budget", price: 300, points: FIT.wayOverBudget }],
    });
    expect(fitEvent(80, { ...cluj, price: null }, { budget: 100 })).toEqual({ score: 80, notes: [] });
  });

  it("adună corecțiile, rămâne între 0 și 100 și nu face potrivit un eveniment fără legătură", () => {
    const strict = { nights: ["festival" as const], travel: "local" as const, budget: 100 };
    const all = fitEvent(72, cluj, strict, "București");
    expect(all.score).toBe(72 + FIT.otherNight + FIT.farLocal + FIT.overBudget);
    expect(all.notes.map((note) => note.kind)).toEqual(["other-night", "far", "budget"]);
    expect(fitEvent(20, cluj, strict, "București").score).toBe(0);
    expect(fitEvent(98, cluj, { nights: ["concert"] }).score).toBe(100);
    expect(fitEvent(0, cluj, { nights: ["concert"] })).toEqual({ score: 0, notes: [] });
    // Corecțiile pot muta verdictul, dar rămân mai mici decât orice semnal din gusturi.
    expect(verdictFor(fitEvent(66, cluj, { nights: ["concert"] }).score)).toBe("go");
    expect(Math.abs(FIT.otherNight + FIT.farLocal + FIT.wayOverBudget)).toBeLessThan(45);
  });

  it("știe unde e fiecare oraș din setări", () => {
    for (const city of CITIES) expect(CITY_AT[city]).toBeDefined();
  });
});

describe("parsePrefs", () => {
  it("păstrează doar valorile cunoscute, fără dubluri, în ordinea noastră", () => {
    expect(parsePrefs({ genres: ["rock", "jazz", "rock"], nights: ["club"], travel: "near", budget: 250 })).toEqual({
      genres: ["rock", "jazz"], nights: ["club"], travel: "near", budget: 250,
    });
    expect(parsePrefs({ genres: [] })).toEqual({ genres: [] });
    expect(parsePrefs({ team: "none", refused: ["manele"] })).toEqual({ team: "none", refused: ["manele"] });
    expect(parsePrefs({ budget: 0 })).toEqual({ budget: 0 });
  });
  it.each([
    [{ genres: ["inventat"] }], [{ genres: "rock" }], [{ nights: ["stadium"] }], [{ travel: "moon" }],
    [{ team: "steaua-rosie" }], [{ team: "toString" }], [{ genres: ["rock"], refused: ["rock"] }], [{ refused: "rock" }],
    [{ budget: 123 }], [{ budget: "100" }], [{}], [null], [[]], ["x"],
    [{ genres: Array.from({ length: 500 }, () => "rock") }],
  ])("refuză %j", (body) => expect(parsePrefs(body)).toBeUndefined());
  it("ignoră câmpurile pe care nu le cunoaște", () => {
    expect(parsePrefs({ travel: "far", admin: true })).toEqual({ travel: "far" });
  });
});

describe('publicul potrivit', () => {
  it('numără doar comunitățile care trec pragul și împarte publicul pe orașe', async () => {
    const { audienceFor } = await import('@/domain/audience');
    const { ARTISTS } = await import('@/data/artists');
    const catalog = new Map(ARTISTS.map((artist) => [artist.id, artist]));
    const [first, second] = ARTISTS;
    const far = ARTISTS.find((artist) => !artist.genres.some((genre) => first!.genres.includes(genre)) && !artist.similar.includes(first!.id))!;
    const found = audienceFor(
      [first!.id, first!.id, 'nu-exista'],
      [
        { id: 'fani', name: 'Fani', members: 1000, taste: { [first!.id]: 1, [second!.id]: 0.5 }, cities: { Cluj: 0.75, Iași: 0.25 } },
        { id: 'altii', name: 'Alții', members: 500, taste: { [far.id]: 1 }, cities: { Sibiu: 1 } },
      ],
      catalog,
    );
    const fans = found.segments.find((one) => one.id === 'fani')!;
    expect(found.pool).toBe(1500);
    expect(fans.score).toBeGreaterThanOrEqual(70);
    expect(fans.reach).toBe(Math.round(1000 * fans.score / 100));
    expect(found.segments.find((one) => one.id === 'altii')!.reach).toBe(0);
    expect(found.reach).toBe(fans.reach);
    expect(found.artists).toEqual([{ artistId: first!.id, reach: fans.reach }]);
    expect(found.cities.map((one) => one.city)).toEqual(['Cluj', 'Iași']);
    expect(found.cities[0]!.reach).toBe(Math.round(fans.reach * 0.75));
  });
});

describe('analiza planului', () => {
  it('socotește banii la ocuparea estimată și propune schimbări din aceleași cifre', async () => {
    const { insightsFor } = await import('@/domain/insights');
    const { ARTISTS } = await import('@/data/artists');
    const { INFLUENCER_GROUPS } = await import('@/data/influencer-groups');
    const catalog = new Map(ARTISTS.map((artist) => [artist.id, artist]));
    const communities = INFLUENCER_GROUPS.map((group) => ({ id: group.id, name: group.name, members: group.simulatedMembers, taste: group.taste, cities: group.cities }));
    const plan = {
      title: 'Probă', description: '', city: 'Cluj-Napoca', venue: '', startDate: '2027-06-05', capacity: 1000, price: 100,
      sets: [{ id: 'a', artistId: 'ian', stage: 'Mare', start: '2027-06-05T20:00', end: '2027-06-05T21:00' }],
      budget: [{ label: 'Scenă', amount: 250_000 }], sponsors: [], tips: [],
    };
    const found = insightsFor(plan, communities, catalog);
    expect(found.money.potential).toBe(100_000);
    expect(found.money.averagePrice).toBe(100);
    expect(found.money.breakEven).toBe(2500);
    expect(found.money.expected).toBe(Math.round(100_000 * Math.min(1, found.fill! / 100)));
    expect(found.money.result).toBe(found.money.expected - 250_000);
    expect(found.suggestions).toContainEqual({ kind: 'loss', breakEven: 2500, capacity: 1000 });
    const adds = found.suggestions.filter((one) => one.kind === 'add-artist');
    expect(adds.length).toBeGreaterThan(0);
    expect(adds.every((one) => one.gain > 0 && one.artistId !== 'ian' && !catalog.get(one.artistId)!.fictional)).toBe(true);

    const empty = insightsFor({ ...plan, sets: [], free: true as const }, communities, catalog);
    expect(empty.audience.reach).toBe(0);
    expect(empty.money).toMatchObject({ potential: 0, expected: 0, breakEven: null });
    expect(empty.suggestions[0]).toEqual({ kind: 'no-artists' });
  });
});
