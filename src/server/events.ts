import type { EventCardData, EventDetailsData, ScheduleDay, SetRow } from '@/domain/api';
import { matchEvent, verdictFor, type Catalog, type EventMatch } from '@/domain/matching';
import { buildPersonalPlan, groupByDay, type ScoredSet } from '@/domain/schedule';
import type { EventRecord, Taste } from '@/domain/types';
import { findEvent, getArtists, listUpcomingEvents } from './catalog';

const TOP_ARTISTS = 3;

const nameIn = (catalog: Catalog) => (id: string) => catalog.get(id)?.name ?? id;

function toCard(event: EventRecord, match: EventMatch, catalog: Catalog): EventCardData {
  const { slug, title, startDate, endDate, venue, city, lat, lng, price, fictional } = event;
  const topArtists = match.artists.slice(0, TOP_ARTISTS).map((a) => a.artistId).map(nameIn(catalog));
  return {
    slug, title, startDate, endDate, venue, city, lat, lng, price, fictional,
    score: match.score,
    verdict: match.verdict,
    reason: match.reason,
    topArtists,
    moreArtists: match.artists.length - topArtists.length,
  };
}

export async function getForYou(taste: Taste, now = new Date()): Promise<EventCardData[]> {
  const catalog = await getArtists();
  return (await listUpcomingEvents(now))
    .map((event) => toCard(event, matchEvent(event.lineup, taste, catalog), catalog))
    .sort((a, b) => b.score - a.score || a.startDate.localeCompare(b.startDate));
}

export async function getEventDetails(
  slug: string,
  taste: Taste,
): Promise<EventDetailsData | undefined> {
  const event = await findEvent(slug);
  if (!event) return undefined;
  const catalog = await getArtists();
  const name = nameIn(catalog);
  const match = matchEvent(event.lineup, taste, catalog);

  const scores = new Map(match.artists.map((a) => [a.artistId, a.score]));
  const sets = event.sets.map((set) => ({ ...set, score: scores.get(set.artistId) ?? 0 }));
  const plan = buildPersonalPlan(sets);
  const key = (set: ScoredSet) => `${set.artistId}|${set.start}`;
  const picked = new Set(plan.picks.map(key));

  const toRow = (set: ScoredSet): SetRow => ({
    key: key(set),
    artist: name(set.artistId),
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
    website: event.website,
    checkedAt: event.checkedAt,
    artists: match.artists.map(({ artistId, score, reason }) => ({
      name: name(artistId),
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
