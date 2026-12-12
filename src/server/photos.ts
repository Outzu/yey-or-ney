import { ARTIST_PHOTOS } from '@/data/artist-photos';
import { EVENT_PHOTOS } from '@/data/event-photos';
import { FAN_PHOTOS } from '@/data/fan-photos';
import type { UserRecord } from './accounts/types';
import { publishedRecord } from './published';

export const artistPhoto = (id: string) => (id in ARTIST_PHOTOS ? `/artists/${id}.webp` : null);
export const fanPhoto = (id: string) => (id in FAN_PHOTOS ? `/fans/${id}.webp` : null);
export const eventPhoto = (slug: string) => {
  const kind = Object.hasOwn(EVENT_PHOTOS, slug) ? EVENT_PHOTOS[slug] : undefined;
  if (kind) return { src: `/events/${slug}.webp`, kind };
  // Evenimentele publicate de organizatori au imaginea încărcată de ei, dacă au pus una.
  const uploaded = publishedRecord(slug)?.photo;
  return uploaded ? { src: uploaded, kind: 'photo' as const } : null;
};
export const userPhoto = (user: UserRecord) =>
  user.photo ? `/api/photos/${user.handle}?v=${user.photo}` : null;
