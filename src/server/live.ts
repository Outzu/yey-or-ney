import { SALES } from '@/data/sales';
import { SITES } from '@/data/sites';
import { defaultSite, FROM_WEST, simulate, type LiveData } from '@/domain/live';
import type { UserRecord } from './accounts/types';
import { findEvent, hasEnded } from './catalog';
import { feed } from './feed';
import { fanPhoto } from './photos';
import { listFans } from './preferences';

/** Fără bilete puse în vânzare nu știm capacitatea. */
const DEFAULT_CROWD = 5_000;
/** Orașe de pe litoral: acolo oamenii vin doar dinspre uscat. */
const SEASIDE = new Set(['Costinești', 'Constanța', 'Mamaia', 'Năvodari', 'Vama Veche']);

/**
 * Harta live a unui eveniment care nu s-a încheiat. Mulțimea e simulată, iar prietenii sunt fanii demo:
 * nimeni nu își trimite încă locația. Vizitatorii nu primesc prieteni deloc.
 */
export async function getLive(slug: string, user: UserRecord | undefined, now = new Date()): Promise<LiveData | undefined> {
  const event = await findEvent(slug);
  if (!event || hasEnded(event, now)) return undefined;
  const { title, venue, city, lat, lng } = event;
  const drawn = SITES[slug];
  const site = drawn ?? defaultSite({ lat, lng }, [...new Set(event.sets.map((set) => set.stage))]);
  const people = SALES[slug]?.types.reduce((sum, type) => sum + type.capacity, 0) ?? DEFAULT_CROWD;
  const fans = user ? listFans() : [];
  const crowd = simulate({ lat, lng }, site, people, fans.length, now.getTime(), SEASIDE.has(city) ? FROM_WEST : undefined);
  const friends = fans.map(({ id, name }, i) => ({ id, name, photo: fanPhoto(id), ...crowd.friends[i]! }));
  if (user) {
    const notes = feed();
    for (const friend of friends) if (friend.status === 'here') await notes?.arrived(user, friend.id, slug);
  }
  return {
    event: { slug, title, venue, city, lat, lng },
    site,
    drawn: !!drawn,
    counts: crowd.counts,
    arriving: crowd.arriving,
    heat: crowd.heat,
    travelling: crowd.travelling,
    zones: site.zones.map((zone, i) => ({ ...zone, people: crowd.zones[i]! })),
    friends: user ? friends : null,
    every: 3,
  };
}
