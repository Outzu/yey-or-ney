import { DEMO_FANS } from '@/data/fans';
import { LOCALES, type Locale } from '@/domain/api';
import type { FanProfile } from '@/domain/types';

export const COOKIES = {
  locale: 'locale',
  fan: 'demo-fan',
  session: 'session',
  oauth: 'oauth',
  /** Cumpărătorul fără cont. */
  guest: 'guest',
  /** „spotify_youtube.korn.metallica”: sursele, apoi artiștii găsiți. */
  found: 'found',
} as const;

export interface Preferences {
  locale: Locale;
  fan: FanProfile;
}

export const parseLocale = (value: unknown) => LOCALES.find((locale) => locale === value);
export const parseFan = (value: unknown) => DEMO_FANS.find((fan) => fan.id === value);

export function readCookie(header: string, name: string): string | undefined {
  for (const part of header.split(';')) {
    const [key, value] = part.trim().split('=');
    if (key === name && value) return value;
  }
  return undefined;
}

// Româna rămâne implicită indiferent de limba browserului; engleza se alege manual.
export function readPreferences(cookieHeader: string): Preferences {
  return {
    locale: parseLocale(readCookie(cookieHeader, COOKIES.locale)) ?? 'ro',
    fan: parseFan(readCookie(cookieHeader, COOKIES.fan)) ?? DEMO_FANS[0],
  };
}

export const listFans = (): readonly FanProfile[] => DEMO_FANS;
