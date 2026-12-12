import { ARTIST_PHOTOS } from '@/data/artist-photos';
import { EVENT_PHOTOS } from '@/data/event-photos';
import { FAN_PHOTOS } from '@/data/fan-photos';
import type { UserRecord } from './accounts/types';

export const artistPhoto = (id: string) => (id in ARTIST_PHOTOS ? `/artists/${id}.webp` : null);
export const fanPhoto = (id: string) => (id in FAN_PHOTOS ? `/fans/${id}.webp` : null);
export const eventPhoto = (slug: string) => {
  const kind = Object.hasOwn(EVENT_PHOTOS, slug) ? EVENT_PHOTOS[slug] : undefined;
  return kind ? { src: `/events/${slug}.webp`, kind } : null;
};
export const userPhoto = (user: UserRecord) =>
  user.photo ? `/api/photos/${user.handle}?v=${user.photo}` : null;
