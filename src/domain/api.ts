import type { Reason, Verdict } from './matching';
import type { Genre, Price } from './types';

/** Contractul dintre server (/api) și browser. */

export const LOCALES = ['ro', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export interface SessionData {
  locale: Locale;
  fan: { id: string; name: string };
  fans: { id: string; name: string; artists: string[] }[];
  /** null pentru vizitatori, care folosesc fanii demo. */
  user: { name: string; photo: string | null; hasTaste: boolean } | null;
  signInOptions: SignInOption[];
}

export type LinkedService = 'google' | 'spotify';
export type SignInOption = LinkedService | 'local';

/** Servicii din care putem citi, la cerere, artiștii ascultați. */
export const MUSIC_SOURCES = ['spotify', 'youtube'] as const;
export type MusicSource = (typeof MUSIC_SOURCES)[number];

export const SERVICE_NAMES: Record<LinkedService | MusicSource, string> = {
  google: 'Google',
  spotify: 'Spotify',
  youtube: 'YouTube',
};

export interface PhotoCreditData {
  name: string;
  author: string;
  licence: string;
  licenceUrl?: string;
  source: string;
}

export interface ArtistOption {
  id: string;
  name: string;
  photo: string | null;
  genres: Genre[];
}

export interface AccountData {
  name: string;
  handle: string;
  isPublic: boolean;
  showArtists: boolean;
  showEvents: boolean;
  city: string;
  photo: string | null;
  links: LinkedService[];
  artists: { id: string; name: string; weight: number }[];
  /** Serviciile pentru care serverul are chei. */
  musicSources: MusicSource[];
  /** Artiștii tocmai găsiți în conturile muzicale, încă neconfirmați; null dacă nu s-a căutat. */
  found: { sources: MusicSource[]; artists: string[] } | null;
}

export interface ProfileData {
  name: string;
  handle: string;
  city: string;
  photo: string | null;
  /** ISO 8601 */
  since: string;
  isPublic: boolean;
  isOwner: boolean;
  /** null când utilizatorul a ales să ascundă secțiunea. Proprietarul își vede tot profilul. */
  music: {
    artists: { id: string; name: string; genre: Genre | null; photo: string | null }[];
    /** Ponderea fiecărui gen, 0..1 față de cel mai ascultat. */
    genres: { genre: Genre; share: number }[];
  } | null;
  events: { slug: string; title: string; city: string; startDate: string }[] | null;
  /** Doar pentru proprietar: ce i se potrivește cel mai bine. */
  matches: EventCardData[];
}

/** direct: îl asculți; close: artist sau gen apropiat. */
export type ArtistKind = 'direct' | 'close' | 'none';

export interface EventCardData {
  slug: string;
  title: string;
  startDate: string;
  endDate: string;
  venue: string;
  city: string;
  lat: number;
  lng: number;
  price: Price | null;
  fictional: boolean;
  score: number;
  verdict: Verdict;
  reason: Reason;
  topArtists: { name: string; kind: ArtistKind }[];
  moreArtists: number;
}

export interface SetRow {
  key: string;
  artist: string;
  stage: string;
  start: string;
  end: string;
  score: number;
  verdict: Verdict;
  inPlan: boolean;
  clashesWith?: string;
}

export interface ScheduleDay {
  day: string;
  sets: SetRow[];
}

export interface ArtistRow {
  name: string;
  score: number;
  verdict: Verdict;
  reason: Reason;
  day?: string;
}

export interface EventDetailsData extends EventCardData {
  website?: string;
  checkedAt?: string;
  artists: ArtistRow[];
  /** Goale când organizatorul nu a publicat încă orele. */
  schedule: ScheduleDay[];
  plan: ScheduleDay[];
  missed: SetRow[];
}
