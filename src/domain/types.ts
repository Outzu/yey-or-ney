export const GENRES = [
  "manele", "pop", "rock", "indie", "metal", "hiphop", "trap",
  "edm", "techno", "house", "dnb", "jazz", "soul", "folk",
  "standup", "theatre", "sport",
] as const;
export type Genre = (typeof GENRES)[number];

/** Orașele din setări; afișate doar pe profil. */
export const CITIES = [
  'București', 'Cluj-Napoca', 'Timișoara', 'Iași', 'Constanța', 'Brașov', 'Sibiu', 'Craiova', 'Oradea',
] as const;

export interface Artist {
  id: string;
  name: string;
  genres: Genre[];
  /** Legături către alți artiști din catalog. Se citesc în ambele sensuri. */
  similar: string[];
  /** Artist inventat, folosit doar în evenimentele demonstrative. */
  fictional?: true;
}

/** Cât de mult ascultă fanul fiecare artist: id -> 0..1 (1 = cel mai ascultat). */
export type Taste = Readonly<Record<string, number>>;

export interface FanProfile {
  id: string;
  name: string;
  taste: Taste;
}

export interface StageSet {
  artistId: string;
  stage: string;
  /** ISO 8601 cu offset, de exemplu 2027-02-13T22:00:00+02:00 */
  start: string;
  end: string;
}

export interface LineupEntry {
  artistId: string;
  /** Ziua anunțată oficial (YYYY-MM-DD), dacă există. */
  day?: string;
}

export interface Price {
  amount: number;
  currency: "RON" | "EUR";
  /** true când sursa precizează că taxele se adaugă separat. */
  plusFees?: true;
}

export const EVENT_KINDS = ['music', 'standup', 'theatre', 'sport'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export interface EventRecord {
  slug: string;
  title: string;
  description?: { ro: string; en: string };
  /** YYYY-MM-DD, inclusiv ambele capete. */
  startDate: string;
  endDate: string;
  venue: string;
  city: string;
  lat: number;
  lng: number;
  price: Price | null;
  lineup: LineupEntry[];
  /** Gol când organizatorul nu a publicat încă orele. */
  sets: StageSet[];
  fictional: boolean;
  /** Publicat de un organizator din Event Builder, nu din catalogul nostru. */
  published?: true;
  /** Declarate de organizator la publicare. */
  kind?: EventKind;
  organizer?: string;
  partner?: string;
  rules?: string;
  /** Preluat din prototip, fără să fi fost verificat pe site-ul oficial. */
  unverified?: true;
  website?: string;
  /** Când au fost verificate datele publice (YYYY-MM-DD). */
  checkedAt?: string;
}
