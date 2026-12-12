import express, { Router, type Request, type Response } from 'express';
import { MAX_COMMENT, MAX_POST, parseStars, parseText, rewardFor } from '@/domain/feed';
import { withUser } from './account-routes';
import type { UserRecord } from './accounts/types';
import { feed } from './feed';
import { groups } from './groups';
import type { Feed } from './feed/service';

const json = express.json({ limit: '8kb' });
const id = (req: Request) => String(req.params['id']);

/** Cere cont și feed pornit (adică vânzări și conturi). */
const posting = (action: (feed: Feed, user: UserRecord, req: Request, res: Response) => Promise<void>) =>
  withUser(async (user, req, res) => {
    const current = feed();
    if (current) await action(current, user, req, res);
    else res.sendStatus(404);
  });

export const feedRoutes = Router();

feedRoutes.post('/feed/posts', json, posting(async (feed, user, req, res) => {
  const slug = req.body?.slug ?? null;
  const text = parseText(req.body?.text, MAX_POST);
  const stars = parseStars(req.body?.stars);
  const groupId: unknown = req.body?.groupId ?? undefined;
  if ((slug !== null && typeof slug !== 'string') || !text || stars === undefined) return void res.sendStatus(400);
  if (groupId !== undefined) {
    // În grup scriu doar membrii lui.
    if (typeof groupId !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(groupId)) return void res.sendStatus(400);
    if (!(await groups()?.isMember(user, groupId))) return void res.sendStatus(403);
  }
  const result = await feed.create(user, slug, text, stars, groupId);
  if (result === 'too-many') res.status(429).json({ error: result });
  else if (result === 'no-event' || result === 'not-started') res.status(400).json({ error: result });
  else res.status(201).json(result);
}));

/** Câte o poză pe cerere, până la limită. */
feedRoutes.post('/feed/posts/:id/photos', express.raw({ type: 'image/jpeg', limit: '400kb' }), posting(async (feed, user, req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.sendStatus(400);
  res.sendStatus((await feed.addPhoto(user, id(req), req.body)) ? 204 : 404);
}));

feedRoutes.get('/feed/posts/:id/photo', async (req, res) => {
  const version = String(req.query['v']);
  if (!/^[0-9a-f]{8}$/.test(version)) return void res.sendStatus(404);
  const photo = await feed()?.photo(id(req), version);
  if (!photo) return void res.sendStatus(404);
  // Adresa conține versiunea, deci poza se poate păstra mult.
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.type('image/jpeg').send(photo);
});

feedRoutes.delete('/feed/posts/:id', posting(async (feed, user, req, res) => {
  res.sendStatus((await feed.delete(user, id(req))) ? 204 : 404);
}));

feedRoutes.post('/feed/posts/:id/like', posting(async (feed, user, req, res) => {
  const result = await feed.like(user, id(req));
  if (result) res.json(result);
  else res.sendStatus(404);
}));

feedRoutes.post('/feed/posts/:id/comments', json, posting(async (feed, user, req, res) => {
  const text = parseText(req.body?.text, MAX_COMMENT);
  if (!text) return void res.sendStatus(400);
  const result = await feed.comment(user, id(req), text);
  if (result === 'no-post') res.sendStatus(404);
  else if (result === 'too-many') res.status(429).json({ error: result });
  else res.status(201).json(result);
}));

feedRoutes.post('/notifications/read', posting(async (feed, user, _req, res) => {
  await feed.markRead(user);
  res.sendStatus(204);
}));

feedRoutes.post('/rewards/redeem', json, posting(async (feed, user, req, res) => {
  const cost = req.body?.cost;
  if (typeof cost !== 'number' || !rewardFor(cost)) return void res.sendStatus(400);
  const code = await feed.redeem(user, cost);
  if (code) res.status(201).json({ code });
  else res.status(409).json({ error: 'not-enough' });
}));
