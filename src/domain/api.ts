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
  user: { name: string; hasTaste: boolean } | null;
  signInOptions: SignInOption[];
}

export type LinkedService = 'google' | 'spotify';
export type SignInOption = LinkedService | 'local';

export interface ArtistOption {
  id: string;
  name: string;
  genres: Genre[];
}

export interface AccountData {
  name: string;
  handle: string;
  isPublic: boolean;
  showArtists: boolean;
  showEvents: boolean;
  links: LinkedService[];
  artists: { id: string; name: string; weight: number }[];
  /** Serverul are chei Google, deci YouTube se poate conecta. */
  canConnectYouTube: boolean;
  /** Artiștii tocmai găsiți pe YouTube, încă neconfirmați; null dacă nu s-a căutat. */
  youtubeArtists: string[] | null;
}

export interface ProfileData {
  name: string;
  /** null când utilizatorul a ales să ascundă secțiunea. */
  artists: string[] | null;
  events: { slug: string; title: string }[] | null;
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
