import express, { Router, type CookieOptions, type Request, type Response } from 'express';
import { accounts, signInOptions } from './accounts';
import { finishOAuth, finishYouTube, providerOf, startOAuth, type OAuthService, type PendingOAuth } from './accounts/oauth';
import { SESSION_MS } from './accounts/service';
import { PROVIDERS, type UserChanges, type UserRecord } from './accounts/types';
import { currentUser } from './api';
import { env } from './env';
import { COOKIES, readCookie } from './preferences';
import { readYouTubeArtists } from './youtube';

const cookie: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.production,
  path: '/',
};

const TEN_MINUTES = 10 * 60 * 1000;

const cookiesOf = (req: Request) => req.headers.cookie ?? '';
const parseProvider = (value: unknown) => PROVIDERS.find((provider) => provider === value);

function beginOAuth(service: OAuthService, req: Request, res: Response) {
  // Cookie-urile țin de host, deci pornim mereu de pe adresa pe care revine serviciul.
  if (req.get('host') !== env.publicUrl.host) {
    res.redirect(new URL(req.originalUrl, env.publicUrl).href);
    return;
  }
  const { url, pending } = startOAuth(service);
  res.cookie(COOKIES.oauth, Buffer.from(JSON.stringify(pending)).toString('base64url'), {
    ...cookie,
    maxAge: TEN_MINUTES,
  });
  res.redirect(url);
}

async function startSession(res: Response, userId: string) {
  const session = await accounts()!.createSession(userId);
  res.cookie(COOKIES.session, session, { ...cookie, maxAge: SESSION_MS });
}

/** Rulează acțiunea doar pentru un utilizator autentificat; altfel 401. */
const withUser =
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

accountRoutes.get('/auth/youtube/start', async (req, res) => {
  if (!env.google) res.sendStatus(404);
  else if (await currentUser(cookiesOf(req))) beginOAuth('youtube', req, res);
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
  const fail = (reason: string) => res.redirect(`/cont?eroare=${reason}`);
  const provider = parseProvider(req.params.provider);
  const saved = readCookie(cookiesOf(req), COOKIES.oauth);
  res.clearCookie(COOKIES.oauth, cookie);
  if (!provider || !accounts()) return void res.sendStatus(404);

  const { code, state } = req.query;
  if (!saved || typeof code !== 'string' || typeof state !== 'string') return fail('anulat');
  let service: OAuthService = provider;
  try {
    const pending = JSON.parse(Buffer.from(saved, 'base64url').toString()) as PendingOAuth;
    if (providerOf(pending.service) !== provider || pending.state !== state) return fail('anulat');
    service = pending.service;
    if (service === 'youtube') {
      if (!(await currentUser(cookiesOf(req)))) return res.redirect('/cont');
      const found = await readYouTubeArtists(await finishYouTube(code, pending.verifier));
      // Tokenul se aruncă aici. Artiștii așteaptă confirmarea în chestionar; punctul ține lista goală vizibilă.
      res.cookie(COOKIES.youtube, `.${found.join('.')}`, { ...cookie, maxAge: TEN_MINUTES });
      return res.redirect('/?gusturi=artisti');
    }
    const identity = await finishOAuth(provider, code, pending.verifier);
    const user = await currentUser(cookiesOf(req));
    const result = await accounts()!.signIn(identity, user);
    if ('error' in result) return fail('alt-cont');
    if (!user) await startSession(res, result.userId);
    const ask = !user && (await accounts()!.needsTaste(result.userId));
    res.redirect(ask ? '/?gusturi=1' : '/cont');
  } catch (error) {
    console.error(`Conectarea ${service} a eșuat:`, error instanceof Error ? error.message : error);
    fail(service === 'youtube' ? 'youtube' : 'esuat');
  }
});

accountRoutes.post('/auth/local', async (_req, res) => {
  if (!signInOptions().includes('local')) return void res.sendStatus(404);
  await startSession(res, await accounts()!.signInLocally('Fan local'));
  res.sendStatus(204);
});

accountRoutes.post('/auth/logout', withUser(async (user, _req, res) => {
  await accounts()!.endSessions(user.id);
  res.clearCookie(COOKIES.youtube, cookie).clearCookie(COOKIES.session, cookie).sendStatus(204);
}));

accountRoutes.put('/account/taste', json, withUser(async (user, req, res) => {
  const picked = strings(req.body?.picked);
  const favourites = strings(req.body?.favourites);
  const saved = picked && favourites && (await accounts()!.saveInterview(user, picked, favourites));
  if (saved) res.clearCookie(COOKIES.youtube, cookie);
  res.sendStatus(saved ? 204 : 400);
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

accountRoutes.delete('/account/links/:provider', withUser(async (user, req, res) => {
  const provider = parseProvider(req.params['provider']);
  if (!provider) return void res.sendStatus(404);
  res.sendStatus((await accounts()!.unlink(user, provider)) === 'ok' ? 204 : 409);
}));

accountRoutes.delete('/account', json, withUser(async (user, req, res) => {
  if (req.body?.confirm !== user.handle) return void res.sendStatus(400);
  await accounts()!.delete(user);
  res.clearCookie(COOKIES.youtube, cookie).clearCookie(COOKIES.session, cookie).sendStatus(204);
}));
