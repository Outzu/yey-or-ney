import { ARTISTS } from '@/data/artists';
import { EVENTS } from '@/data/events';
import type { Artist, EventRecord } from '@/domain/types';

/*
 * Singurul loc care citește catalogul. Acum întoarce datele seed; la Pasul 2
 * trece pe Firestore (Admin SDK), de aceea funcțiile sunt deja asincrone.
 */

const artists: ReadonlyMap<string, Artist> = new Map(ARTISTS.map((a) => [a.id, a]));

export async function getArtists(): Promise<ReadonlyMap<string, Artist>> {
  return artists;
}

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' });

/** Ziua din România, ca „2026-12-12”. */
export const dayOf = (now: Date) => DAY.format(now);

export const hasEnded = (event: EventRecord, now: Date) => event.endDate < dayOf(now);

export async function listAllEvents(): Promise<EventRecord[]> {
  return EVENTS;
}

export async function listUpcomingEvents(now: Date): Promise<EventRecord[]> {
  return EVENTS.filter((event) => !hasEnded(event, now));
}

export async function findEvent(slug: string): Promise<EventRecord | undefined> {
  return EVENTS.find((event) => event.slug === slug);
}
