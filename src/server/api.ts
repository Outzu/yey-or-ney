import { ARTIST_PHOTOS } from '@/data/artist-photos';
import { FAN_PHOTOS } from '@/data/fan-photos';
import { FEED_PHOTOS } from '@/data/feed-photos';
import { INFLUENCER_GROUPS } from '@/data/influencer-groups';
import {
  MUSIC_SOURCES,
  type AccountData,
  type ArtistOption,
  type GroupsData,
  type PhotoCreditsData,
  type ProfileData,
  type SessionData,
} from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import { DEMO_ORGANIZER } from '@/domain/organizer';
import { genreShares, knowsFan } from '@/domain/taste';
import type { Taste } from '@/domain/types';
import { accounts, signInOptions } from './accounts';
import type { UserRecord } from './accounts/types';
import { findEvent, getArtists } from './catalog';
import { env } from './env';
import { getEventDetails, getForYou, searchEvents } from './events';
import { feed } from './feed';
import { demoFeed } from './feed/demo';
import { getLive } from './live';
import { isDemoUser, organizers, visitorOf } from './organizer';
import { sales } from './sales';
import { buyerOf } from './sales/buyer';
import { orderData, saleData } from './sales/views';
import { groups } from './groups';
import { influencerSummary, influencerView } from './groups/public';
import { demoGroup } from './groups/service';
import { artistPhoto, userPhoto } from './photos';
import { COOKIES, listFans, readCookie, readPreferences } from './preferences';

export type ApiResult = { status: 200; body: object | null } | { status: 404 };

const ok = (body: object | null): ApiResult => ({ status: 200, body });
const NOT_FOUND: ApiResult = { status: 404 };

export async function currentUser(cookieHeader: string): Promise<UserRecord | undefined> {
  return accounts()?.fromSession(readCookie(cookieHeader, COOKIES.session));
}

async function sortedArtists(taste: Taste) {
  const catalog = await getArtists();
  return Object.entries(taste)
    .sort((a, b) => b[1] - a[1])
    .map(([id, weight]) => ({ id, weight, name: catalog.get(id)?.name ?? id }));
}

/** Artiștii găsiți în conturile muzicale, păstrați în cookie până la confirmare. */
export function readFound(cookieHeader: string): AccountData['found'] {
  const [sources, ...artists] = readCookie(cookieHeader, COOKIES.found)?.split('.') ?? [];
  if (!sources) return null;
  return { sources: MUSIC_SOURCES.filter((source) => sources.split('_').includes(source)), artists };
}

async function toAccount(user: UserRecord, cookieHeader: string): Promise<AccountData> {
  const catalog = await getArtists();
  const found = readFound(cookieHeader);
  return {
    name: user.displayName,
    handle: user.handle,
    city: user.city ?? '',
    photo: userPhoto(user),
    isPublic: user.isPublic,
    showArtists: user.showArtists,
    showEvents: user.showEvents,
    links: (['google', 'spotify'] as const).filter((provider) => user.links[provider]),
    artists: await sortedArtists(user.taste),
    prefs: user.prefs ?? {},
    musicSources: MUSIC_SOURCES.filter((source) => env[source === 'youtube' ? 'google' : 'spotify']),
    found: found && { ...found, artists: found.artists.filter((id) => catalog.has(id)) },
  };
}

async function toProfile(user: UserRecord, isOwner: boolean): Promise<ProfileData> {
  const catalog = await getArtists();
  const events = await Promise.all(user.attended.map(findEvent));
  return {
    name: user.displayName,
    handle: user.handle,
    city: user.city ?? '',
    photo: userPhoto(user),
    since: user.createdAt,
    isPublic: user.isPublic,
    isOwner,
    music:
      isOwner || user.showArtists
        ? {
            artists: (await sortedArtists(user.taste)).map(({ id, name }) => ({
              id, name, genre: catalog.get(id)?.genres[0] ?? null, photo: artistPhoto(id),
            })),
            genres: genreShares(user.taste, catalog).slice(0, 6),
          }
        : null,
    events:
      isOwner || user.showEvents
        ? events.flatMap((event) =>
            event
              ? [{ slug: event.slug, title: event.title, city: event.city, startDate: event.startDate }]
              : [],
          )
        : null,
    matches:
      isOwner && Object.keys(user.taste).length > 0
        ? (await getForYou(user.taste, user)).filter((event) => event.verdict !== 'no').slice(0, 4)
        : [],
  };
}

async function listArtistOptions(): Promise<ArtistOption[]> {
  return [...(await getArtists()).values()]
    .filter((artist) => !artist.fictional)
    .map(({ id, name, genres }) => ({ id, name, genres, photo: artistPhoto(id) }));
}

/**
 * Rutele GET din /api. Le apelează atât Express (pentru browser), cât și
 * randarea de pe server, direct, fără un drum în plus prin rețea.
 */
export async function handleGet(url: string, cookieHeader: string): Promise<ApiResult> {
  const { pathname, searchParams } = new URL(url, 'http://localhost');
  if (pathname === '/api/artists') return ok(await listArtistOptions());

  const handle = /^\/api\/profiles\/([a-z0-9-]+)$/.exec(pathname)?.[1];
  const { locale, fan } = readPreferences(cookieHeader);
  const user = await currentUser(cookieHeader);
  if (handle) {
    const profile = await accounts()?.profile(handle, user);
    return profile ? ok(await toProfile(profile, profile.id === user?.id)) : NOT_FOUND;
  }
  const taste = user?.taste ?? fan.taste;

  if (pathname === '/api/session') {
    return ok({
      locale,
      fan: { id: fan.id, name: fan.name },
      fans: await Promise.all(
        listFans().map(async ({ id, name, taste }) => ({
          id,
          name,
          artists: (await sortedArtists(taste)).slice(0, 3).map((artist) => artist.name),
        })),
      ),
      user: user
        ? {
            name: (await organizers()?.of(user))?.demo ? DEMO_ORGANIZER.names[locale] : user.displayName,
            handle: user.handle,
            photo: userPhoto(user),
            hasTaste: knowsFan(user.taste, user.prefs),
            unread: (await feed()?.unread(user)) ?? 0,
            organizer: !!(await organizers()?.of(user)),
          }
        : null,
      signInOptions: signInOptions(),
    } satisfies SessionData);
  }
  if (pathname === '/api/account') return ok(user ? await toAccount(user, cookieHeader) : null);
  if (pathname === '/api/profile') return ok(user ? await toProfile(user, true) : null);
  if (pathname === '/api/groups') {
    return ok({
      groups: user ? await groups()!.list(user) : null,
      publicGroups: (await groups()?.listPublic()) ?? (await Promise.all(INFLUENCER_GROUPS.map((group) => influencerSummary(group, 0)))),
    } satisfies GroupsData);
  }
  if (pathname === '/api/groups/demo') return ok({ ...(await demoGroup(fan)), chemistry: null });

  const groupId = /^\/api\/groups\/([A-Za-z0-9_-]{1,32})$/.exec(pathname)?.[1];
  if (groupId) {
    const taste = user?.taste ?? fan.taste;
    const demo = INFLUENCER_GROUPS.find((group) => group.id === groupId);
    const group = groups() ? await groups()!.view(user, groupId, taste) : demo && (await influencerView(demo, taste));
    // Chimia compară gusturile celui care privește; fără ele nu avem ce compara.
    return group ? ok(user && knowsFan(user.taste, user.prefs) ? group : { ...group, chemistry: null }) : NOT_FOUND;
  }

  const inviteCode = /^\/api\/invites\/([A-Za-z0-9-]{1,16})$/.exec(pathname)?.[1];
  if (inviteCode !== undefined) {
    const code = normalizeCode(inviteCode);
    const invite = code && (await groups()?.invite(code, user));
    return invite ? ok(invite) : NOT_FOUND;
  }

  if (pathname === '/api/photo-credits') {
    const artists = (await listArtistOptions()).filter((artist) => artist.photo);
    const names = new Map([
      ...listFans().map((fan) => [fan.id, fan.name] as const),
      ...INFLUENCER_GROUPS.map(({ influencer }) => [influencer.photo, influencer.name] as const),
    ]);
    return ok({
      artists: artists.map(({ id, name }) => ({ name, ...ARTIST_PHOTOS[id]! })),
      fans: [
        ...Object.entries(FAN_PHOTOS).map(([id, credit]) => ({ name: names.get(id) ?? id, ...credit })),
        ...Object.values(FEED_PHOTOS).map(({ label, ...credit }) => ({ name: `Feed: ${label}`, ...credit })),
      ],
    } satisfies PhotoCreditsData);
  }
  if (pathname === '/api/feed') {
    const groupId = searchParams.get('grup');
    if (groupId) {
      // Postările unui grup: publice la grupurile publice, altfel doar pentru membri.
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(groupId)) return NOT_FOUND;
      const group = groups() ? await groups()!.view(user, groupId) : INFLUENCER_GROUPS.some((g) => g.id === groupId);
      return group ? ok(await (feed() ?? demoFeed()).view(user, undefined, groupId)) : NOT_FOUND;
    }
    const filter = searchParams.get('eveniment');
    const eventSlug = filter && /^[a-z0-9-]+$/.test(filter) ? filter : undefined;
    return ok(await (feed() ?? demoFeed()).view(user, eventSlug));
  }
  if (pathname === '/api/notifications') return ok(user && feed() ? await feed()!.notifications(user) : null);
  if (pathname === '/api/rewards') return ok(user && feed() ? await feed()!.rewards(user) : null);

  const shop = sales();
  const saleSlug = /^\/api\/sales\/([a-z0-9-]+)$/.exec(pathname)?.[1];
  if (saleSlug) {
    const data = shop && (await saleData(shop, saleSlug));
    return data ? ok(data) : NOT_FOUND;
  }
  if (pathname === '/api/tickets') {
    // Contul demo e al tuturor: nu preia comenzile vizitatorului și nu arată bilete; omul le vede ca vizitator.
    const owner = (await isDemoUser(user)) ? undefined : user;
    const buyer = shop && (await buyerOf(shop, owner, cookieHeader));
    if (!shop || !buyer) return ok(null);
    const orders = await shop.tickets(buyer);
    // Fără cont și fără bilete: pagina propune autentificarea.
    if (!user && orders.length === 0) return ok(null);
    return ok(await Promise.all(orders.map((order) => orderData(shop, order))));
  }
  const orderId = /^\/api\/orders\/([a-f0-9]+)$/.exec(pathname)?.[1];
  if (orderId) {
    const buyer = shop && (await buyerOf(shop, (await isDemoUser(user)) ? undefined : user, cookieHeader, orderId));
    const order = buyer && (await shop.order(orderId, buyer));
    return order ? ok(await orderData(shop!, order)) : NOT_FOUND;
  }
  // null pentru oricine nu e organizator; fiecare își vede doar evenimentele proprii.
  if (pathname.startsWith('/api/organizer')) {
    const tools = organizers();
    const record = await tools?.of(user);
    if (!tools || !record) return ok(null);
    const organizer = tools.at(record, visitorOf(cookieHeader), '');
    if (pathname === '/api/organizer') return ok(await tools.panel(organizer, user!));
    if (pathname === '/api/organizer/sales') return ok(await tools.sales(organizer));
    const [, kind, id] = /^\/api\/organizer\/(drafts|programs|finished|audience)\/([a-z0-9-]+)$/.exec(pathname) ?? [];
    const found =
      kind === 'drafts' ? await tools.draft(organizer, id!)
      : kind === 'programs' ? await tools.program(organizer, id!)
      : kind === 'finished' ? await tools.finished(organizer, id!)
      : kind === 'audience' ? await tools.audience(organizer, id!)
      : undefined;
    return found ? ok(found) : NOT_FOUND;
  }
  if (pathname === '/api/for-you') return ok(await getForYou(taste, user));
  if (pathname === '/api/events') {
    const { q = '', trecute, ...filter } = Object.fromEntries(searchParams);
    return ok(await searchEvents(taste, q, trecute === '1', filter, user, await (feed() ?? demoFeed()).buzz()));
  }

  const live = /^\/api\/events\/([a-z0-9-]+)\/live$/.exec(pathname)?.[1];
  if (live) {
    const data = await getLive(live, user);
    return data ? ok(data) : NOT_FOUND;
  }

  const slug = /^\/api\/events\/([a-z0-9-]+)$/.exec(pathname)?.[1];
  const event = slug && (await getEventDetails(slug, taste, user));
  return event ? ok(event) : NOT_FOUND;
}
