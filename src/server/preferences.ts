import { DEMO_FANS } from '@/data/fans';
import { LOCALES, type Locale, type SessionData } from '@/domain/api';
import type { FanProfile } from '@/domain/types';

export const COOKIES = { locale: 'locale', fan: 'demo-fan' } as const;

export interface Preferences {
  locale: Locale;
  fan: FanProfile;
}

export const parseLocale = (value: unknown) => LOCALES.find((locale) => locale === value);
export const parseFan = (value: unknown) => DEMO_FANS.find((fan) => fan.id === value);

function readCookie(header: string, name: string): string | undefined {
  for (const part of header.split(';')) {
    const [key, value] = part.trim().split('=');
    if (key === name) return value;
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

export function toSession({ locale, fan }: Preferences): SessionData {
  return {
    locale,
    fan: { id: fan.id, name: fan.name },
    fans: DEMO_FANS.map(({ id, name }) => ({ id, name })),
  };
}
