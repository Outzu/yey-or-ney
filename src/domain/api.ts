import type { Reason, Verdict } from './matching';
import type { Price } from './types';

/** Contractul dintre server (/api) și browser. */

export const LOCALES = ['ro', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export interface SessionData {
  locale: Locale;
  fan: { id: string; name: string };
  fans: { id: string; name: string }[];
}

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
  topArtists: string[];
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
