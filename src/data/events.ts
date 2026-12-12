import type { EventRecord, LineupEntry, StageSet } from "@/domain/types";
import { DEMO_FESTIVALS } from "./demo-festivals";
import { PROTO_EVENTS } from "./proto-events";

const CHECKED = "2026-12-12";
const lineup = (...ids: string[]): LineupEntry[] => ids.map((artistId) => ({ artistId }));

/**
 * Festivaluri reale: doar ce era public la data din `checkedAt`. Line-up-urile
 * sunt parțiale, iar orele nu au fost anunțate, deci `sets` rămâne gol.
 * Nu completa din ediții trecute și nu inventa ore.
 */
const REAL: EventRecord[] = [
  {
    slug: "jazz-in-the-park-2027",
    title: "Jazz in the Park 2027",
    startDate: "2027-06-25",
    endDate: "2027-06-27",
    venue: "Parcul Etnografic Național „Romulus Vuia”",
    city: "Cluj-Napoca",
    lat: 46.7793,
    lng: 23.5526,
    price: { amount: 299, currency: "RON" },
    lineup: lineup("kamasi-washington", "marcus-miller"),
    sets: [],
    fictional: false,
    website: "https://jazzinthepark.ro",
    checkedAt: CHECKED,
  },
  {
    slug: "beach-please-2027",
    title: "Beach, Please! 2027",
    startDate: "2027-07-07",
    endDate: "2027-07-11",
    venue: "Nibiru",
    city: "Costinești",
    lat: 43.9497,
    lng: 28.6335,
    price: { amount: 189, currency: "EUR" },
    lineup: lineup("lil-uzi-vert", "yeat", "swae-lee", "trippie-redd", "ken-carson"),
    sets: [],
    fictional: false,
    website: "https://beach-please.ro",
    checkedAt: CHECKED,
  },
  {
    slug: "electric-castle-2027",
    title: "Electric Castle 2027",
    startDate: "2027-07-15",
    endDate: "2027-07-18",
    venue: "Castelul Bánffy",
    city: "Bonțida",
    lat: 46.9146,
    lng: 23.8117,
    price: { amount: 159, currency: "EUR", plusFees: true },
    lineup: [
      { artistId: "limp-bizkit", day: "2027-07-16" },
      { artistId: "five-seconds-of-summer", day: "2027-07-16" },
      { artistId: "sombr", day: "2027-07-17" },
      { artistId: "noisia", day: "2027-07-17" },
      { artistId: "joey-valence-brae" },
    ],
    sets: [],
    fictional: false,
    website: "https://electriccastle.ro",
    checkedAt: CHECKED,
  },
  {
    slug: "rockstadt-fest-2027",
    title: "Rockstadt Fest 2027",
    startDate: "2027-07-26",
    endDate: "2027-07-30",
    venue: "Rockstadt Festival Grounds",
    city: "Ghimbav",
    lat: 45.6629,
    lng: 25.5061,
    price: { amount: 950, currency: "RON", plusFees: true },
    lineup: [
      { artistId: "slash-myles-kennedy", day: "2027-07-26" },
      ...lineup(
        "jinjer", "venom", "overkill", "mgla", "therion", "six-feet-under",
        "lake-of-tears", "triptykon", "towards-the-sinister",
      ),
    ],
    sets: [],
    fictional: false,
    website: "https://bilete.rockstadtextremefest.ro",
    checkedAt: CHECKED,
  },
  {
    slug: "untold-2027",
    title: "UNTOLD 2027",
    startDate: "2027-08-05",
    endDate: "2027-08-08",
    venue: "Cluj Arena",
    city: "Cluj-Napoca",
    lat: 46.7685,
    lng: 23.5724,
    // Sursele se contrazic, deci nu afișăm un preț.
    price: null,
    lineup: lineup(
      "pitbull", "dj-snake", "boris-brejcha", "holy-priest", "yousuke-yukimatsu",
      "timmy-trumpet", "padre-guilherme", "alan-walker",
    ),
    sets: [],
    fictional: false,
    website: "https://untold.com",
    checkedAt: CHECKED,
  },
  {
    slug: "summer-well-2027",
    title: "Summer Well 2027",
    startDate: "2027-08-13",
    endDate: "2027-08-15",
    venue: "Domeniul Știrbey",
    city: "Buftea",
    lat: 44.5636,
    lng: 25.9411,
    price: { amount: 495, currency: "RON", plusFees: true },
    lineup: lineup("fontaines-dc"),
    sets: [],
    fictional: false,
    website: "https://summerwell.ro",
    checkedAt: CHECKED,
  },
];

const set = (artistId: string, stage: string, start: string, end: string): StageSet => ({
  artistId, stage, start, end,
});

function invented(
  event: Omit<EventRecord, "lineup" | "fictional" | "website" | "checkedAt">,
): EventRecord {
  return {
    ...event,
    lineup: event.sets.map(({ artistId }) => ({ artistId })),
    fictional: true,
  };
}

/** Evenimente, cluburi și artiști inventați, ca să putem testa programul cu ore. */
const INVENTED: EventRecord[] = [
  // Deja trecut: nu mai apare în liste, dar are recenzii demo în feed.
  invented({
    slug: "craciun-la-subsol",
    title: "Crăciun la Subsol",
    startDate: "2026-12-05",
    endDate: "2026-12-05",
    venue: "Club Subsol",
    city: "București",
    lat: 44.4323,
    lng: 26.1006,
    price: { amount: 50, currency: "RON" },
    sets: [
      set("crina-briliant", "Ring", "2026-12-05T22:00:00+02:00", "2026-12-05T23:30:00+02:00"),
      set("nelu-subsol", "Ring", "2026-12-05T23:30:00+02:00", "2026-12-06T02:00:00+02:00"),
    ],
  }),
  invented({
    slug: "manele-la-subsol",
    title: "Manele la Subsol",
    startDate: "2027-02-13",
    endDate: "2027-02-13",
    venue: "Club Subsol",
    city: "București",
    lat: 44.4323,
    lng: 26.1006,
    price: { amount: 60, currency: "RON" },
    sets: [
      set("crina-briliant", "Ring", "2027-02-13T22:00:00+02:00", "2027-02-13T23:30:00+02:00"),
      set("nelu-subsol", "Ring", "2027-02-13T23:30:00+02:00", "2027-02-14T02:00:00+02:00"),
    ],
  }),
  invented({
    slug: "noapte-la-hala-zero",
    title: "Noapte la Hala Zero",
    startDate: "2027-02-27",
    endDate: "2027-02-27",
    venue: "Hala Zero",
    city: "Cluj-Napoca",
    lat: 46.7842,
    lng: 23.6135,
    price: { amount: 80, currency: "RON" },
    sets: [
      set("disco-zacusca", "Hala", "2027-02-27T22:00:00+02:00", "2027-02-28T00:00:00+02:00"),
      set("ana-volt", "Hala", "2027-02-28T00:00:00+02:00", "2027-02-28T02:30:00+02:00"),
      set("kabel-9", "Hala", "2027-02-28T02:30:00+02:00", "2027-02-28T05:00:00+02:00"),
    ],
  }),
  invented({
    slug: "cartier-live",
    title: "Cartier Live",
    startDate: "2027-03-12",
    endDate: "2027-03-12",
    venue: "Club Etaj 10",
    city: "Iași",
    lat: 47.1585,
    lng: 27.6014,
    price: { amount: 50, currency: "RON" },
    sets: [
      set("mc-covrig", "Club", "2027-03-12T21:30:00+02:00", "2027-03-12T22:45:00+02:00"),
      set("blocul-47", "Club", "2027-03-12T23:00:00+02:00", "2027-03-13T00:30:00+02:00"),
    ],
  }),
  invented({
    slug: "neon-pe-bega",
    title: "Neon pe Bega",
    startDate: "2027-05-28",
    endDate: "2027-05-29",
    venue: "Malul Begăi",
    city: "Timișoara",
    lat: 45.7489,
    lng: 21.2257,
    price: { amount: 180, currency: "RON" },
    sets: [
      set("trio-amurg", "Scena Mal", "2027-05-28T18:00:00+03:00", "2027-05-28T19:15:00+03:00"),
      set("lia-neon", "Scena Pod", "2027-05-28T18:45:00+03:00", "2027-05-28T20:00:00+03:00"),
      set("capsuni-pe-asfalt", "Scena Mal", "2027-05-28T19:45:00+03:00", "2027-05-28T21:00:00+03:00"),
      set("frigiderul-rosu", "Scena Pod", "2027-05-28T20:30:00+03:00", "2027-05-28T21:45:00+03:00"),
      set("ana-volt", "Scena Mal", "2027-05-28T21:30:00+03:00", "2027-05-28T23:30:00+03:00"),
      set("nelu-subsol", "Scena Pod", "2027-05-28T22:15:00+03:00", "2027-05-28T23:45:00+03:00"),
      set("asfalt-3000", "Scena Pod", "2027-05-29T18:30:00+03:00", "2027-05-29T19:45:00+03:00"),
      set("tramvaiul-33", "Scena Mal", "2027-05-29T19:00:00+03:00", "2027-05-29T20:30:00+03:00"),
      set("blocul-47", "Scena Pod", "2027-05-29T20:15:00+03:00", "2027-05-29T21:30:00+03:00"),
      set("fier-beton", "Scena Mal", "2027-05-29T21:00:00+03:00", "2027-05-29T22:30:00+03:00"),
      set("disco-zacusca", "Scena Pod", "2027-05-29T22:00:00+03:00", "2027-05-29T23:30:00+03:00"),
      set("kabel-9", "Scena Mal", "2027-05-29T23:00:00+03:00", "2027-05-30T01:00:00+03:00"),
    ],
  }),
];

export const EVENTS: EventRecord[] = [...REAL, ...INVENTED, ...DEMO_FESTIVALS, ...PROTO_EVENTS];
