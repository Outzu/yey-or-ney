import type { Site } from './live';
import { CITY_AT } from './matching';
import type { DraftContent, TicketPlan } from './organizer';
import { programDay, toInstant, toMinutes } from './program';
import type { Sale } from './sales';
import type { Artist, EventRecord, StageSet } from './types';

export type PublishError = 'no-artists' | 'no-tickets' | 'no-place' | 'past';

/** Ciorna fără bilete construite se vinde cu un singur tip, la prețul și capacitatea din plan. */
export function ticketsOf(content: Pick<DraftContent, 'tickets' | 'price' | 'capacity' | 'free'>): TicketPlan[] {
  if (content.free) return [];
  if (content.tickets?.length) return content.tickets;
  return content.capacity > 0 ? [{ id: 'general', name: 'Acces general', kind: 'pass', price: content.price, capacity: content.capacity }] : [];
}

/** Centrul incintei desenate sau, fără ea, al orașului, dacă îl cunoaștem. */
export function placeOf(content: Pick<DraftContent, 'city' | 'site'>): readonly [number, number] | undefined {
  const points = content.site?.perimeter ?? [];
  if (points.length) {
    return [points.reduce((sum, point) => sum + point.lat, 0) / points.length, points.reduce((sum, point) => sum + point.lng, 0) / points.length];
  }
  const city = content.city.trim().toLowerCase();
  return Object.entries(CITY_AT).find(([name]) => name.toLowerCase() === city)?.[1];
}

/** Ora de pe afiș, cu decalajul României din acea zi: „2027-06-12T19:00:00+03:00”. */
function withOffset(local: string): string | undefined {
  const instant = toInstant(local);
  if (instant === undefined) return undefined;
  const hours = (toMinutes(local) - instant) / 60;
  return `${local}:00+0${hours}:00`;
}

/** Fără `sale` la intrare liberă: nu se vinde și nu se rezervă nimic. */
export interface Published { event: EventRecord; sale?: Sale; site?: Site; artists?: Artist[] }

/** Ciorna devine eveniment public cu bilete. Nu schimbă nimic din plan: doar îl trece în forma catalogului. */
export function toPublished(content: DraftContent, slug: string, today: string): Published | PublishError {
  if (!content.sets.length) return 'no-artists';
  if (content.startDate <= today) return 'past';
  const tickets = ticketsOf(content);
  if (!tickets.length && !content.free) return 'no-tickets';
  const place = placeOf(content);
  if (!place) return 'no-place';
  // Participanții adăugați de mână primesc un id legat de adresa evenimentului, deci unic în tot catalogul.
  const custom = new Map((content.performers ?? []).map((one, index) => [one.id, { id: `u-${slug}-${index + 1}`, name: one.name, genres: [], similar: [] } satisfies Artist]));
  const idOf = (artistId: string) => custom.get(artistId)?.id ?? artistId;
  const sets: StageSet[] = [];
  for (const { artistId, stage, start, end } of [...content.sets].sort((a, b) => a.start.localeCompare(b.start))) {
    const [from, to] = [withOffset(start), withOffset(end)];
    if (!from || !to) return 'no-artists';
    sets.push({ artistId: idOf(artistId), stage, start: from, end: to });
  }
  const days = content.sets.map((set) => programDay(set)).sort();
  const text = content.description.trim();
  // Ora e cea a României; toInstant o dă în minute de la 1970.
  const opens = content.saleStart ? toInstant(content.saleStart) : undefined;
  const opensAt = opens === undefined ? undefined : opens * 60_000;
  return {
    event: {
      slug, title: content.title, ...(text && { description: { ro: text, en: text } }),
      startDate: content.startDate, endDate: [content.startDate, days.at(-1)!, content.endDate ?? ''].sort().at(-1)!,
      venue: content.venue, city: content.city, lat: place[0], lng: place[1],
      price: { amount: content.free ? 0 : Math.min(...tickets.map((ticket) => ticket.price)), currency: 'RON' },
      lineup: [...new Set(content.sets.map((set) => idOf(set.artistId)))].map((artistId) => ({ artistId })),
      sets, fictional: false, published: true,
      ...(content.kind && { kind: content.kind }), ...(content.organizer && { organizer: content.organizer }),
      ...(content.partner && { partner: content.partner }), ...(content.rules && { rules: content.rules }),
    },
    ...(!content.free && { sale: {
      currency: 'RON',
      types: tickets.map(({ id, name, price, capacity, details }) => ({ id, name: { ro: name, en: name }, price: price * 100, capacity, ...(details && { details }) })),
      promos: {},
      ...(content.maxPerBuyer && { maxTickets: content.maxPerBuyer }),
      ...(opensAt !== undefined && { opensAt }),
      ...(content.rules && { rules: content.rules }),
    } }),
    ...(content.site && { site: content.site }),
    ...(custom.size && { artists: [...custom.values()] }),
  };
}

/** Adresa evenimentului: titlul fără diacritice, plus un cod scurt, ca să nu se ciocnească de alt eveniment. */
export const slugOf = (title: string, code: string) =>
  `${title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'eveniment'}-${code}`;
