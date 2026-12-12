import type { AccountData, ArtistOption, ProfileData, SessionData } from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import type { Taste } from '@/domain/types';
import { accounts, signInOptions } from './accounts';
import type { UserRecord } from './accounts/types';
import { findEvent, getArtists } from './catalog';
import { env } from './env';
import { getEventDetails, getForYou, searchEvents } from './events';
import { groups } from './groups';
import { demoGroup } from './groups/service';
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

async function toAccount(user: UserRecord, cookieHeader: string): Promise<AccountData> {
  const catalog = await getArtists();
  const found = readCookie(cookieHeader, COOKIES.youtube);
  return {
    name: user.displayName,
    handle: user.handle,
    isPublic: user.isPublic,
    showArtists: user.showArtists,
    showEvents: user.showEvents,
    links: (['google', 'spotify'] as const).filter((provider) => user.links[provider]),
    artists: await sortedArtists(user.taste),
    canConnectYouTube: !!env.google,
    youtubeArtists: found?.split('.').filter((id) => catalog.has(id)) ?? null,
  };
}

async function toProfile(user: UserRecord): Promise<ProfileData> {
  const events = await Promise.all(user.attended.map(findEvent));
  return {
    name: user.displayName,
    artists: user.showArtists ? (await sortedArtists(user.taste)).slice(0, 12).map((a) => a.name) : null,
    events: user.showEvents
      ? events.flatMap((event) => (event ? [{ slug: event.slug, title: event.title }] : []))
      : null,
  };
}

async function listArtistOptions(): Promise<ArtistOption[]> {
  return [...(await getArtists()).values()]
    .filter((artist) => !artist.fictional)
    .map(({ id, name, genres }) => ({ id, name, genres }));
}

/**
 * Rutele GET din /api. Le apelează atât Express (pentru browser), cât și
 * randarea de pe server, direct, fără un drum în plus prin rețea.
 */
export async function handleGet(url: string, cookieHeader: string): Promise<ApiResult> {
  const { pathname, searchParams } = new URL(url, 'http://localhost');
  if (pathname === '/api/artists') return ok(await listArtistOptions());

  const handle = /^\/api\/profiles\/([a-z0-9-]+)$/.exec(pathname)?.[1];
  if (handle) {
    const profile = await accounts()?.publicProfile(handle);
    return profile ? ok(await toProfile(profile)) : NOT_FOUND;
  }

  const { locale, fan } = readPreferences(cookieHeader);
  const user = await currentUser(cookieHeader);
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
        ? { name: user.displayName, hasTaste: Object.keys(user.taste).length > 0 }
        : null,
      signInOptions: signInOptions(),
    } satisfies SessionData);
  }
  if (pathname === '/api/account') return ok(user ? await toAccount(user, cookieHeader) : null);
  if (pathname === '/api/groups') return ok(user ? { groups: await groups()!.list(user) } : null);
  if (pathname === '/api/groups/demo') return ok(await demoGroup(fan));

  const groupId = /^\/api\/groups\/([A-Za-z0-9_-]{1,32})$/.exec(pathname)?.[1];
  if (groupId) {
    const group = user && (await groups()!.view(user, groupId));
    return group ? ok(group) : NOT_FOUND;
  }

  const inviteCode = /^\/api\/invites\/([A-Za-z0-9-]{1,16})$/.exec(pathname)?.[1];
  if (inviteCode !== undefined) {
    const code = normalizeCode(inviteCode);
    const invite = code && (await groups()?.invite(code, user));
    return invite ? ok(invite) : NOT_FOUND;
  }
  if (pathname === '/api/for-you') return ok(await getForYou(taste));
  if (pathname === '/api/events') {
    return ok(await searchEvents(taste, searchParams.get('q') ?? ''));
  }

  const slug = /^\/api\/events\/([a-z0-9-]+)$/.exec(pathname)?.[1];
  const event = slug && (await getEventDetails(slug, taste));
  return event ? ok(event) : NOT_FOUND;
}
