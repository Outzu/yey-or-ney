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

export async function listUpcomingEvents(now: Date): Promise<EventRecord[]> {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(now);
  return EVENTS.filter((event) => event.endDate >= today);
}

export async function findEvent(slug: string): Promise<EventRecord | undefined> {
  return EVENTS.find((event) => event.slug === slug);
}
