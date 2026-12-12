import express, { Router, type CookieOptions, type Request, type Response } from 'express';
import { accounts, signInOptions } from './accounts';
import { finishOAuth, startOAuth, type PendingSignIn } from './accounts/oauth';
import { SESSION_MS } from './accounts/service';
import { PROVIDERS, type UserChanges, type UserRecord } from './accounts/types';
import { currentUser } from './api';
import { env } from './env';
import { COOKIES, readCookie } from './preferences';

const cookie: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.production,
  path: '/',
};

const cookiesOf = (req: Request) => req.headers.cookie ?? '';
const parseProvider = (value: unknown) => PROVIDERS.find((provider) => provider === value);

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

accountRoutes.get('/auth/:provider/start', (req, res) => {
  const provider = parseProvider(req.params.provider);
  if (!provider || !signInOptions().includes(provider)) {
    res.sendStatus(404);
    return;
  }
  // Cookie-urile țin de host, deci pornim mereu de pe adresa pe care revine serviciul.
  if (req.get('host') !== env.publicUrl.host) {
    res.redirect(new URL(req.originalUrl, env.publicUrl).href);
    return;
  }
  const { url, pending } = startOAuth(provider);
  res.cookie(COOKIES.oauth, Buffer.from(JSON.stringify(pending)).toString('base64url'), {
    ...cookie,
    maxAge: 10 * 60 * 1000,
  });
  res.redirect(url);
});

accountRoutes.get('/auth/:provider/callback', async (req, res) => {
  const fail = (reason: string) => res.redirect(`/cont?eroare=${reason}`);
  const provider = parseProvider(req.params.provider);
  const saved = readCookie(cookiesOf(req), COOKIES.oauth);
  res.clearCookie(COOKIES.oauth, cookie);
  if (!provider || !accounts()) return void res.sendStatus(404);

  const { code, state } = req.query;
  if (!saved || typeof code !== 'string' || typeof state !== 'string') return fail('anulat');
  try {
    const pending = JSON.parse(Buffer.from(saved, 'base64url').toString()) as PendingSignIn;
    if (pending.provider !== provider || pending.state !== state) return fail('anulat');
    const identity = await finishOAuth(provider, code, pending.verifier);
    const user = await currentUser(cookiesOf(req));
    const result = await accounts()!.signIn(identity, user);
    if ('error' in result) return fail('alt-cont');
    if (!user) await startSession(res, result.userId);
    const ask = !user && (await accounts()!.needsTaste(result.userId));
    res.redirect(ask ? '/gusturi' : '/cont');
  } catch (error) {
    console.error('Autentificare eșuată:', error instanceof Error ? error.message : error);
    fail('esuat');
  }
});

accountRoutes.post('/auth/local', async (_req, res) => {
  if (!signInOptions().includes('local')) return void res.sendStatus(404);
  await startSession(res, await accounts()!.signInLocally('Fan local'));
  res.sendStatus(204);
});

accountRoutes.post('/auth/logout', withUser(async (user, _req, res) => {
  await accounts()!.endSessions(user.id);
  res.clearCookie(COOKIES.session, cookie).sendStatus(204);
}));

accountRoutes.put('/account/taste', json, withUser(async (user, req, res) => {
  const picked = strings(req.body?.picked);
  const favourites = strings(req.body?.favourites);
  const saved = picked && favourites && (await accounts()!.saveInterview(user, picked, favourites));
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
  res.clearCookie(COOKIES.session, cookie).sendStatus(204);
}));
