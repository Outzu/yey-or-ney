import express, { Router, type CookieOptions, type Request, type Response } from 'express';
import { MUSIC_SOURCES, type MusicSource } from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import { MAX_ARTISTS, parsePrefs } from '@/domain/taste';
import { CITIES } from '@/domain/types';
import { accounts, signInOptions } from './accounts';
import { finishOAuth, finishMusic, providerOf, startOAuth, type OAuthService, type PendingOAuth } from './accounts/oauth';
import { SESSION_MS } from './accounts/service';
import { PROVIDERS, type UserChanges, type UserRecord } from './accounts/types';
import { currentUser, readFound } from './api';
import { env } from './env';
import { feed } from './feed';
import { groups } from './groups';
import { MAX_NAME } from './groups/service';
import { isDemoUser, organizers } from './organizer';
import { COOKIES, readCookie } from './preferences';
import { sales } from './sales';
import { readSpotifyArtists } from './spotify';
import { readYouTubeArtists } from './youtube';

export const cookie: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.production,
  path: '/',
};

const TEN_MINUTES = 10 * 60 * 1000;

const READERS: Record<MusicSource, (accessToken: string) => Promise<string[]>> = {
  spotify: readSpotifyArtists,
  youtube: readYouTubeArtists,
};

export const cookiesOf = (req: Request) => req.headers.cookie ?? '';
const parseProvider = (value: unknown) => PROVIDERS.find((provider) => provider === value);

const parseOrder = (value: unknown) =>
  typeof value === 'string' && /^[a-f0-9]{24}$/.test(value) ? value : undefined;

function beginOAuth(service: OAuthService, req: Request, res: Response) {
  // Cookie-urile țin de host, deci pornim mereu de pe adresa pe care revine serviciul.
  // În producție, Host poate fi cel intern al proxy-ului, iar redirectul s-ar repeta la nesfârșit.
  if (!env.production && req.get('host') !== env.publicUrl.host) {
    res.redirect(new URL(req.originalUrl, env.publicUrl).href);
    return;
  }
  const { url, pending } = startOAuth(service);
  const invite = typeof req.query['cod'] === 'string' && normalizeCode(req.query['cod']);
  if (invite) pending.invite = invite;
  const order = parseOrder(req.query['comanda']);
  if (order) pending.order = order;
  res.cookie(COOKIES.oauth, Buffer.from(JSON.stringify(pending)).toString('base64url'), {
    ...cookie,
    maxAge: TEN_MINUTES,
  });
  res.redirect(url);
}

export async function startSession(res: Response, userId: string) {
  const session = await accounts()!.createSession(userId);
  res.cookie(COOKIES.session, session, { ...cookie, maxAge: SESSION_MS });
}

/** Rulează acțiunea doar pentru un utilizator autentificat; altfel 401. */
export const withUser =
  (action: (user: UserRecord, req: Request, res: Response) => Promise<void>) =>
  async (req: Request, res: Response) => {
    const user = await currentUser(cookiesOf(req));
    if (user) await action(user, req, res);
    else res.sendStatus(401);
  };

const strings = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.length <= 200 && value.every((item) => typeof item === 'string')
    ? value
    : undefined;

function parseChanges(body: Record<string, unknown>): UserChanges | undefined {
  const changes: UserChanges = {};
  for (const key of ['isPublic', 'showArtists', 'showEvents'] as const) {
    const value = body[key];
    if (value === undefined) continue;
    if (typeof value !== 'boolean') return undefined;
    changes[key] = value;
  }
  if (body['name'] !== undefined) {
    const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
    if (!name || name.length > 40) return undefined;
    changes.displayName = name;
  }
  if (body['city'] !== undefined) {
    const city = ['', ...CITIES].find((known) => known === body['city']);
    if (city === undefined) return undefined;
    changes.city = city;
  }
  return Object.keys(changes).length ? changes : undefined;
}

function parseCounts(value: unknown): Record<string, number> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const entries = Object.entries(value);
  return entries.length <= 500 && entries.every(([, count]) => typeof count === 'number')
    ? Object.fromEntries(entries)
    : undefined;
}

export const accountRoutes = Router();
const json = express.json({ limit: '64kb' });

accountRoutes.get('/music/:source/start', async (req, res) => {
  const source = MUSIC_SOURCES.find((known) => known === req.params.source);
  if (!source || !env[providerOf(`${source}-music`)]) res.sendStatus(404);
  else if (await isDemoUser(await currentUser(cookiesOf(req)))) res.redirect('/organizator');
  else if (await currentUser(cookiesOf(req))) beginOAuth(`${source}-music`, req, res);
  else res.redirect('/cont');
});

accountRoutes.get('/auth/:provider/start', (req, res) => {
  const provider = parseProvider(req.params.provider);
  if (!provider || !signInOptions().includes(provider)) {
    res.sendStatus(404);
    return;
  }
  beginOAuth(provider, req, res);
});

accountRoutes.get('/auth/:provider/callback', async (req, res) => {
  const fail = async (reason: string) =>
    res.redirect(`${(await currentUser(cookiesOf(req))) ? '/setari' : '/cont'}?eroare=${reason}`);
  const provider = parseProvider(req.params.provider);
  const saved = readCookie(cookiesOf(req), COOKIES.oauth);
  res.clearCookie(COOKIES.oauth, cookie);
  if (!provider || !accounts()) return void res.sendStatus(404);
  // Contului demo, folosit de oricine, nu i se leagă nicio identitate și niciun serviciu de muzică.
  if (await isDemoUser(await currentUser(cookiesOf(req)))) return void res.redirect('/organizator');

  const { code, state } = req.query;
  if (!saved || typeof code !== 'string' || typeof state !== 'string') return await fail('anulat');
  let service: OAuthService = provider;
  try {
    const pending = JSON.parse(Buffer.from(saved, 'base64url').toString()) as PendingOAuth;
    if (providerOf(pending.service) !== provider || pending.state !== state) return await fail('anulat');
    service = pending.service;
    const source = MUSIC_SOURCES.find((known) => `${known}-music` === service);
    if (source) {
      if (!(await currentUser(cookiesOf(req)))) return res.redirect('/cont');
      const artists = await READERS[source](await finishMusic(source, code, pending.verifier));
      // Tokenul se aruncă aici. Artiștii așteaptă confirmarea în chestionar, împreună cu cei din celălalt serviciu.
      const before = readFound(cookiesOf(req));
      const sources = new Set([...(before?.sources ?? []), source]);
      const all = [...new Set([...(before?.artists ?? []), ...artists])].slice(0, MAX_ARTISTS);
      res.cookie(COOKIES.found, [[...sources].join('_'), ...all].join('.'), { ...cookie, maxAge: TEN_MINUTES });
      return res.redirect('/?gusturi=artisti');
    }
    const identity = await finishOAuth(provider, code, pending.verifier);
    const user = await currentUser(cookiesOf(req));
    const result = await accounts()!.signIn(identity, user);
    if ('error' in result) return await fail('alt-cont');
    if (user) return res.redirect('/setari');
    await startSession(res, result.userId);
    // Comanda are cronometru, deci chestionarul așteaptă.
    const order = parseOrder(pending.order);
    if (order) return res.redirect(`/comanda/${order}`);
    const ask = await accounts()!.needsTaste(result.userId);
    // Cu invitație, revine la ea (chestionarul se deschide peste); intră în grup abia când apasă butonul.
    const invite = pending.invite && normalizeCode(pending.invite);
    if (invite) res.redirect(`/grupuri/intra/${invite}${ask ? '?gusturi=1' : ''}`);
    else res.redirect(ask ? '/?gusturi=1' : '/cont');
  } catch (error) {
    console.error(`Conectarea ${service} a eșuat:`, error instanceof Error ? error.message : error);
    const apiOff = error instanceof Error && error.cause === 'accessNotConfigured';
    await fail(apiOff ? 'youtube-api' : service.endsWith('-music') ? service : 'esuat');
  }
});

accountRoutes.post('/auth/local', async (_req, res) => {
  if (!signInOptions().includes('local')) return void res.sendStatus(404);
  await startSession(res, await accounts()!.signInLocally('Fan local'));
  res.sendStatus(204);
});

accountRoutes.post('/auth/logout', withUser(async (user, _req, res) => {
  await accounts()!.endSessions(user.id);
  res.clearCookie(COOKIES.found, cookie).clearCookie(COOKIES.session, cookie).sendStatus(204);
}));

accountRoutes.put('/account/taste', json, withUser(async (user, req, res) => {
  const picked = strings(req.body?.picked);
  const favourites = strings(req.body?.favourites);
  const saved = picked && favourites && (await accounts()!.saveInterview(user, picked, favourites));
  if (!saved) return void res.sendStatus(400);
  res.clearCookie(COOKIES.found, cookie).json({ earned: await quizPoints(user.id) });
}));

/** Punctele pentru pașii de chestionar tocmai completați; chestionarul le arată pe loc. */
async function quizPoints(userId: string): Promise<number> {
  const [fresh] = await accounts()!.byIds([userId]);
  return (fresh && (await feed()?.syncProfile(fresh, true))) ?? 0;
}

/** Răspunsurile din chestionar în afara artiștilor: genuri, felul serii, drum, buget. */
accountRoutes.put('/account/preferences', json, withUser(async (user, req, res) => {
  // Orașul vine odată cu ele, ca ultimul pas al chestionarului să fie o singură cerere.
  const { city, ...answers } = (req.body ?? {}) as Record<string, unknown>;
  const asked = Object.keys(answers).length > 0;
  const place = city === undefined ? undefined : parseChanges({ city });
  const prefs = asked ? parsePrefs(answers) : undefined;
  if ((city !== undefined && !place) || (asked && !prefs) || (!place && !prefs)) return void res.sendStatus(400);
  if (place) await accounts()!.update(user, place);
  if (prefs) await accounts()!.savePrefs(user, prefs);
  res.json({ earned: await quizPoints(user.id) });
}));

accountRoutes.post('/account/takeout', json, withUser(async (user, req, res) => {
  const counts = parseCounts(req.body?.counts);
  if (counts) res.json({ found: await accounts()!.importPlays(user, counts) });
  else res.sendStatus(400);
}));

accountRoutes.patch('/account', json, withUser(async (user, req, res) => {
  const changes = parseChanges(req.body ?? {});
  if (changes) await accounts()!.update(user, changes);
  res.sendStatus(changes ? 204 : 400);
}));

const isJpeg = (data: unknown): data is Buffer =>
  Buffer.isBuffer(data) && data.length > 100 && data.readUIntBE(0, 3) === 0xffd8ff;

// Browserul o micșorează înainte, ceea ce îi scoate și locația din EXIF.
accountRoutes.put('/account/photo', express.raw({ type: 'image/jpeg', limit: '100kb' }), withUser(async (user, req, res) => {
  if (!isJpeg(req.body)) return void res.sendStatus(400);
  await accounts()!.setPhoto(user, req.body);
  res.sendStatus(204);
}));

accountRoutes.delete('/account/photo', withUser(async (user, _req, res) => {
  await accounts()!.setPhoto(user, null);
  res.sendStatus(204);
}));

accountRoutes.get('/photos/:handle', async (req, res) => {
  const user = await accounts()?.profile(req.params.handle, await currentUser(cookiesOf(req)));
  const photo = user?.photo && (await accounts()!.photo(user));
  if (!photo) return void res.sendStatus(404);
  // URL-ul conține versiunea; „private” pentru că profilul poate fi ascuns oricând.
  res.set({ 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
  res.type('image/jpeg').send(photo);
});

accountRoutes.delete('/account/links/:provider', withUser(async (user, req, res) => {
  const provider = parseProvider(req.params['provider']);
  if (!provider) return void res.sendStatus(404);
  // Organizatorul intră și cu parola, deci poate renunța la ultimul serviciu legat.
  const hasPassword = !!(await organizers()?.of(user));
  res.sendStatus((await accounts()!.unlink(user, provider, hasPassword)) === 'ok' ? 204 : 409);
}));

accountRoutes.delete('/account', json, withUser(async (user, req, res) => {
  if (req.body?.confirm !== user.handle) return void res.sendStatus(400);
  await sales()?.forget(user.id);
  await groups()?.removeUser(user.id);
  await feed()?.removeUser(user.id);
  await organizers()?.forget(user.id);
  await accounts()!.delete(user);
  res.clearCookie(COOKIES.found, cookie).clearCookie(COOKIES.session, cookie).sendStatus(204);
}));

const JOIN_STATUS = { 'not-found': 404, full: 409, 'too-many': 409 } as const;

accountRoutes.post('/groups', json, withUser(async (user, req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!name || name.length > MAX_NAME) return void res.sendStatus(400);
  const id = await groups()!.create(user, name, req.body?.isPublic === true);
  // Doar primul grup aduce puncte, deci crearea și ștergerea în șir nu ajută.
  if (id) res.status(201).json({ id, earned: (await feed()?.once(user.id, 'group')) ?? 0 });
  else res.status(409).json({ error: 'too-many' });
}));

accountRoutes.post('/groups/join', json, withUser(async (user, req, res) => {
  const code = typeof req.body?.code === 'string' && normalizeCode(req.body.code);
  if (!code) return void res.sendStatus(404);
  const result = await groups()!.join(user, code);
  if ('error' in result) res.status(JOIN_STATUS[result.error]).json(result);
  else res.json(result);
}));

accountRoutes.post('/groups/:id/join', withUser(async (user, req, res) => {
  const result = await groups()!.joinPublic(user, String(req.params['id']));
  if ('error' in result) res.status(JOIN_STATUS[result.error]).json(result);
  else res.json({ ...result, earned: (await feed()?.once(user.id, 'join')) ?? 0 });
}));

accountRoutes.put('/groups/:id/visibility', json, withUser(async (user, req, res) => {
  const on = req.body?.isPublic;
  if (typeof on !== 'boolean') return void res.sendStatus(400);
  res.sendStatus((await groups()!.setPublic(user, String(req.params['id']), on)) ? 204 : 404);
}));

accountRoutes.put('/groups/:id/demo', json, withUser(async (user, req, res) => {
  const on = req.body?.on;
  if (typeof on !== 'boolean') return void res.sendStatus(400);
  res.sendStatus((await groups()!.setDemoFriends(user, String(req.params['id']), on)) ? 204 : 404);
}));

accountRoutes.get('/groups/:id/photo', async (req, res) => {
  const photo = await groups()?.photo(await currentUser(cookiesOf(req)), req.params.id);
  if (!photo) return void res.sendStatus(404);
  res.set({ 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
  res.type('image/jpeg').send(photo);
});

accountRoutes.put('/groups/:id/photo', express.raw({ type: 'image/jpeg', limit: '100kb' }), withUser(async (user, req, res) => {
  if (!isJpeg(req.body)) return void res.sendStatus(400);
  res.sendStatus((await groups()!.setPhoto(user, String(req.params['id']), req.body)) ? 204 : 404);
}));

accountRoutes.delete('/groups/:id/members/me', withUser(async (user, req, res) => {
  res.sendStatus((await groups()!.leave(user, String(req.params['id']))) ? 204 : 404);
}));

accountRoutes.delete('/groups/:id', withUser(async (user, req, res) => {
  res.sendStatus((await groups()!.delete(user, String(req.params['id']))) ? 204 : 404);
}));
