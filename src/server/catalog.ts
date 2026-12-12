import { ARTISTS } from '@/data/artists';
import { EVENTS } from '@/data/events';
import type { Artist, EventRecord } from '@/domain/types';
import { freshPublished, publishedRecords } from './published';

/*
 * Singurul loc care citește catalogul. Acum întoarce datele seed; la Pasul 2
 * trece pe Firestore (Admin SDK), de aceea funcțiile sunt deja asincrone.
 */

const artists: ReadonlyMap<string, Artist> = new Map(ARTISTS.map((a) => [a.id, a]));

/** Catalogul nostru, plus participanții adăugați de mână la evenimentele publicate. */
export async function getArtists(): Promise<ReadonlyMap<string, Artist>> {
  await freshPublished();
  const extra = publishedRecords().flatMap((record) => record.artists ?? []);
  return extra.length ? new Map([...artists, ...extra.map((artist) => [artist.id, artist] as const)]) : artists;
}

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' });

/** Ziua din România, ca „2026-12-12”. */
export const dayOf = (now: Date) => DAY.format(now);

export const hasEnded = (event: EventRecord, now: Date) => event.endDate < dayOf(now);

/** Catalogul nostru, plus evenimentele publicate de organizatori. */
async function all(): Promise<EventRecord[]> {
  await freshPublished();
  const published = publishedRecords().map((record) => record.event);
  return published.length ? [...EVENTS, ...published] : EVENTS;
}

export async function listAllEvents(): Promise<EventRecord[]> {
  return all();
}

export async function listUpcomingEvents(now: Date): Promise<EventRecord[]> {
  return (await all()).filter((event) => !hasEnded(event, now));
}

export async function findEvent(slug: string): Promise<EventRecord | undefined> {
  return (await all()).find((event) => event.slug === slug);
}
