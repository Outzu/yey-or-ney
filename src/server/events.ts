import { onSale } from './published';
import type {
  ArtistKind,
  EventCardData,
  EventDetailsData,
  EventSearchData,
  GroupEventData,
  ScheduleDay,
  SetRow,
} from '@/domain/api';
import {
  eventFormat,
  fitEvent,
  matchEvent,
  verdictFor,
  type Catalog,
  type EventMatch,
  type FitNote,
  type Reason,
} from '@/domain/matching';
import type { FanPrefs } from '@/domain/taste';
import { eventFilter, summerYear, type EventFilter } from '@/domain/event-filter';
import { groupScore } from '@/domain/group';
import { buildPersonalPlan, groupByDay, type ScoredSet } from '@/domain/schedule';
import { fold } from '@/domain/text';
import type { EventRecord, Genre, Taste } from '@/domain/types';
import { dayOf, findEvent, getArtists, hasEnded, listAllEvents, listUpcomingEvents } from './catalog';
import { artistPhoto, eventPhoto } from './photos';

const TOP_ARTISTS = 3;

const KINDS: Record<Reason['kind'], ArtistKind> = {
  frequent: 'direct',
  listed: 'direct',
  team: 'direct',
  similar: 'close',
  genre: 'close',
  chosen: 'close',
  none: 'none',
};

const nameIn = (catalog: Catalog) => (id: string) => catalog.get(id)?.name ?? id;

/** Răspunsurile din chestionar ale celui pentru care calculăm; vizitatorii și fanii demo nu au. */
export interface Fan {
  prefs?: FanPrefs;
  city?: string;
}

/** Potrivirea din gusturi, corectată cu felul serii, drumul și bugetul. */
function matchFor(event: EventRecord, taste: Taste, catalog: Catalog, fan: Fan = {}): EventMatch & { fit: FitNote[] } {
  const match = matchEvent(event.lineup, taste, catalog, fan.prefs);
  const { score, notes } = fitEvent(
    match.score,
    { format: eventFormat(event, catalog), lat: event.lat, lng: event.lng, price: event.price },
    fan.prefs,
    fan.city,
  );
  return { ...match, score, verdict: verdictFor(score), fit: notes };
}

function toCard(event: EventRecord, match: EventMatch & { fit?: FitNote[] }, catalog: Catalog, now = new Date()): EventCardData {
  const { slug, title, startDate, endDate, venue, city, lat, lng, price, fictional } = event;
  const topArtists = match.artists
    .slice(0, TOP_ARTISTS)
    .map(({ artistId, reason }) => ({ name: nameIn(catalog)(artistId), kind: KINDS[reason.kind] }));
  return {
    slug, title, startDate, endDate, venue, city, lat, lng, price, fictional,
    ended: hasEnded(event, now),
    photo: eventPhoto(slug),
    score: match.score,
    verdict: match.verdict,
    reason: match.reason,
    topArtists,
    moreArtists: match.artists.length - topArtists.length,
    ...(match.fit?.length && { fit: match.fit }),
  };
}

export async function getForYou(taste: Taste, fan?: Fan, now = new Date()): Promise<EventCardData[]> {
  const catalog = await getArtists();
  return (await listUpcomingEvents(now))
    .map((event) => toCard(event, matchFor(event, taste, catalog, fan), catalog))
    .sort((a, b) => b.score - a.score || a.startDate.localeCompare(b.startDate));
}

const STRENGTH: Record<ArtistKind, number> = { direct: 2, close: 1, none: 0 };

/**
 * Evenimentele ordonate pentru un grup. Fiecare membru are scorul lui, iar grupul primește
 * groupScore. Pe afiș apar artiștii cu cel mai bun scor de grup.
 */
export async function getGroupEvents(
  members: readonly { name: string; taste: Taste }[],
  now = new Date(),
): Promise<GroupEventData[]> {
  if (members.length === 0) return [];
  const catalog = await getArtists();
  return (await listUpcomingEvents(now))
    .map((event) => {
      const matches = members.map((member) => matchEvent(event.lineup, member.taste, catalog));
      const score = groupScore(matches.map((match) => match.score));

      const artists = matches[0]!.artists
        .map(({ artistId }) => {
          const each = matches.map((match) => match.artists.find((a) => a.artistId === artistId)!);
          const kind = each
            .map((a) => KINDS[a.reason.kind])
            .reduce((a, b) => (STRENGTH[b] > STRENGTH[a] ? b : a));
          return { artistId, kind, score: groupScore(each.map((a) => a.score)) };
        })
        .sort((a, b) => b.score - a.score);

      const scored = members
        .map((member, i) => ({
          name: member.name,
          score: matches[i]!.score,
          verdict: matches[i]!.verdict,
        }))
        .sort((a, b) => b.score - a.score);
      const least = scored[scored.length - 1]!;
      const top = artists.slice(0, TOP_ARTISTS);

      return {
        ...toCard(event, matches[0]!, catalog),
        score,
        verdict: verdictFor(score),
        reason: { kind: 'none' } as const,
        topArtists: top.map(({ artistId, kind }) => ({ name: nameIn(catalog)(artistId), kind })),
        moreArtists: artists.length - top.length,
        members: scored,
        leastSatisfied: { name: least.name, score: least.score },
      } satisfies GroupEventData;
    })
    .sort((a, b) => b.score - a.score || a.startDate.localeCompare(b.startDate));
}

const TRENDING = 4;
/** Alese de noi pentru demo: stau primele în „În tendințe”, în ordinea asta. */
const PINNED = ['beach-please-2027', 'nibiru-nebula-x-2027'];
const pin = (slug: string) => (PINNED.indexOf(slug) + 1 || PINNED.length + 1);

/** Cuvintele românești după care cineva caută un gen al cărui nume intern e altul. */
const GENRE_WORDS: Partial<Record<Genre, string>> = { standup: 'stand-up comedy', theatre: 'teatru', sport: 'sport fotbal' };

/** Evenimentele, cronologic; caută în titlu, loc, oraș, artiști și genuri. */
export async function searchEvents(
  taste: Taste,
  query: string,
  past = false,
  filter: EventFilter = {},
  fan?: Fan,
  buzz: ReadonlyMap<string, number> = new Map(),
  now = new Date(),
): Promise<EventSearchData> {
  const catalog = await getArtists();
  const words = fold(query.slice(0, 80)).split(/\s+/).filter(Boolean);
  const all = await listAllEvents();
  const genresOf = (event: EventRecord) =>
    new Set(event.lineup.flatMap(({ artistId }) => catalog.get(artistId)?.genres ?? []));
  const matches = eventFilter(filter, dayOf(now));
  const upcoming = await listUpcomingEvents(now);
  const card = (event: EventRecord) => toCard(event, matchFor(event, taste, catalog, fan), catalog);
  const events = (past ? all : upcoming)
    .filter((event) => matches(event, genresOf(event)))
    .filter((event) => {
      const artists = event.lineup.map(({ artistId }) => catalog.get(artistId));
      const text = fold(
        [
          event.title, event.venue, event.city,
          ...artists.flatMap((artist) => (artist ? [artist.name, ...artist.genres, ...artist.genres.map((genre) => GENRE_WORDS[genre] ?? '')] : [])),
        ].join(' '),
      );
      return words.every((word) => text.includes(word));
    })
    .map(card)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  return {
    events,
    // Întâi cele alese, apoi evenimentele reale: cele despre care se scrie în feed, apoi cele mai apropiate.
    trending: [...upcoming]
      .sort((a, b) =>
        pin(a.slug) - pin(b.slug) || Number(a.fictional) - Number(b.fictional)
        || (buzz.get(b.slug) ?? 0) - (buzz.get(a.slug) ?? 0) || a.startDate.localeCompare(b.startDate))
      .slice(0, TRENDING)
      .map(card),
    cities: [...new Set(all.map((event) => event.city))].sort((a, b) => a.localeCompare(b, 'ro')),
    genres: [...new Set(all.flatMap((event) => [...genresOf(event)]))],
    summer: summerYear(dayOf(now)),
  };
}

export async function getEventDetails(
  slug: string,
  taste: Taste,
  fan?: Fan,
): Promise<EventDetailsData | undefined> {
  const event = await findEvent(slug);
  if (!event) return undefined;
  const catalog = await getArtists();
  const name = nameIn(catalog);
  const match = matchFor(event, taste, catalog, fan);

  const scores = new Map(match.artists.map((a) => [a.artistId, a.score]));
  const sets = event.sets.map((set) => ({ ...set, score: scores.get(set.artistId) ?? 0 }));
  const plan = buildPersonalPlan(sets);
  const key = (set: ScoredSet) => `${set.artistId}|${set.start}`;
  const picked = new Set(plan.picks.map(key));

  const toRow = (set: ScoredSet): SetRow => ({
    key: key(set),
    artist: name(set.artistId),
    photo: artistPhoto(set.artistId),
    stage: set.stage,
    start: set.start,
    end: set.end,
    score: set.score,
    verdict: verdictFor(set.score),
    inPlan: picked.has(key(set)),
  });
  const toDays = (list: readonly ScoredSet[]): ScheduleDay[] =>
    groupByDay(list).map(([day, daySets]) => ({ day, sets: daySets.map(toRow) }));

  const announcedDays = new Map(event.lineup.map((entry) => [entry.artistId, entry.day]));

  return {
    ...toCard(event, match, catalog),
    onSale: onSale(event.slug) && !hasEnded(event, new Date()),
    website: event.website,
    checkedAt: event.checkedAt,
    unverified: !!event.unverified,
    published: !!event.published,
    kind: event.kind ?? null,
    organizer: event.organizer ?? null,
    partner: event.partner ?? null,
    rules: event.rules ?? null,
    description: event.description ?? null,
    artists: match.artists.map(({ artistId, score, reason }) => ({
      name: name(artistId),
      photo: artistPhoto(artistId),
      score,
      verdict: verdictFor(score),
      reason,
      day: announcedDays.get(artistId),
    })),
    schedule: toDays(sets),
    plan: toDays(plan.picks),
    missed: plan.missed.map(({ set, clashesWith }) => ({
      ...toRow(set),
      clashesWith: name(clashesWith),
    })),
  };
}
