import { randomBytes } from 'node:crypto';
import express, { Router, type Request, type Response } from 'express';
import type { Locale } from '@/domain/api';
import { isPassword, MAX_BRIEF, MAX_PASSWORD, parseDraft, parseEmail, type DraftContent } from '@/domain/organizer';
import { cookie, cookiesOf, startSession, withUser } from './account-routes';
import { currentUser } from './api';
import { getArtists } from './catalog';
import { organizers, VISITOR_COOKIE, visitorOf } from './organizer';
import { addressKey } from './organizer/limiter';
import type { Desk, Organizers } from './organizer/service';
import { COOKIES, readCookie, readPreferences } from './preferences';
import { draftPhoto } from './published';

// O ciornă duce cu ea și sfârșitul discuției cu asistentul, deci poate trece de câteva zeci de kB.
const json = express.json({ limit: '160kb' });
// req.ip ține cont de „trust proxy”, pus în server.ts după câte proxy-uri stau în fața aplicației.
const address = (req: Request) => addressKey(req.ip);
const VISITOR_MS = 30 * 24 * 60 * 60 * 1000;
const locale = (req: Request): Locale => readPreferences(cookiesOf(req)).locale;
const id = (req: Request) => String(req.params['id']);
const AI_STATUS = { limit: 429, unavailable: 503, refused: 502, failed: 502 } as const;

/** Cere un cont de organizator. Rolul se citește din bază la fiecare cerere. */
const organizing = (action: (tools: Organizers, organizer: Desk, req: Request, res: Response) => Promise<unknown>) =>
  withUser(async (user, req, res) => {
    const tools = organizers();
    const organizer = await tools?.of(user);
    if (!tools || !organizer) return void res.sendStatus(403);
    let visitor = visitorOf(cookiesOf(req));
    // Contul demo e comun, deci ciornele țin de browserul care le-a scris, printr-un cod imposibil de ghicit.
    if (organizer.demo && !visitor) {
      visitor = randomBytes(24).toString('base64url');
      res.cookie(VISITOR_COOKIE, visitor, { ...cookie, maxAge: VISITOR_MS });
    }
    await action(tools, tools.at(organizer, visitor, address(req)), req, res);
  });

/** Scrierile de ciorne au limită pe cont și pe adresă. */
const writing = (action: Parameters<typeof organizing>[0]) =>
  organizing(async (tools, organizer, req, res) => {
    if (tools.allowWrite(organizer)) await action(tools, organizer, req, res);
    else res.sendStatus(429);
  });

const signedInAs = async (req: Request) =>
  readCookie(cookiesOf(req), COOKIES.session)
    ? organizers()?.of(await currentUser(cookiesOf(req)))
    : undefined;

export const organizerRoutes = Router();

/**
 * Contul demo e folosit de oricine, deci scrie doar în uneltele lui: nu postează, nu cumpără, nu schimbă
 * profilul și nu se șterge. Scrierile sunt refuzate aici, înaintea celorlalte rute, dacă nu sunt pe lista
 * scurtă de mai jos. GET-urile nu scriu, cu excepția celor care ar lega un serviciu de cont: pe acelea le
 * refuză și rutele lor (account-routes), ca regula să nu depindă doar de forma adresei.
 */
organizerRoutes.use(async (req, res, next) => {
  // Niciuna dintre adresele noastre nu are nevoie de „%”; scris așa, un nume de rută ar ocoli potrivirile de mai jos.
  if (req.path.includes('%')) return void res.sendStatus(400);
  const linking = /^\/(auth|music)\/[a-z]+\/(start|callback)\/?$/i.test(req.path);
  const reading = req.method === 'GET' || req.method === 'HEAD';
  const allowed = /^\/(organizer\/|auth\/(organizer\/|logout|local)|preferences|notifications\/read)/i.test(req.path);
  if (reading ? !linking : allowed) return next();
  if (!(await signedInAs(req))?.demo) return next();
  if (reading) res.redirect('/organizator');
  else res.status(403).json({ error: 'demo' });
});

/** Ieșirea obișnuită închide toate sesiunile; la contul demo i-ar scoate și pe ceilalți. */
organizerRoutes.post('/auth/logout', async (req, res, next) => {
  if ((await signedInAs(req))?.demo) res.clearCookie(COOKIES.session, cookie).sendStatus(204);
  else next();
});

organizerRoutes.post('/auth/organizer/signup', json, async (req, res) => {
  const tools = organizers();
  if (!tools) return void res.sendStatus(404);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = parseEmail(req.body?.email);
  const password: unknown = req.body?.password;
  if (!name || name.length > 40 || !email || !isPassword(password)) return void res.sendStatus(400);
  const result = await tools.signUp(name, email, password, address(req));
  if (result === 'limit') return void res.sendStatus(429);
  if (result === 'taken') return void res.sendStatus(409);
  await startSession(res, result.userId);
  res.sendStatus(204);
});

organizerRoutes.post('/auth/organizer/login', json, async (req, res) => {
  const tools = organizers();
  if (!tools) return void res.sendStatus(404);
  const email = parseEmail(req.body?.email);
  const password: unknown = req.body?.password;
  if (!email || typeof password !== 'string' || password.length > MAX_PASSWORD) return void res.sendStatus(401);
  const result = await tools.signIn(email, password, address(req));
  if (result === 'limit') return void res.sendStatus(429);
  if (!result) return void res.sendStatus(401);
  await startSession(res, result.userId);
  res.sendStatus(204);
});

organizerRoutes.put('/organizer/password', json, organizing(async (tools, organizer, req, res) => {
  const { current, next } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof current !== 'string' || current.length > MAX_PASSWORD || !isPassword(next)) return void res.sendStatus(400);
  const result = await tools.changePassword(organizer, current, next);
  if (result !== 'ok') return void res.sendStatus({ demo: 403, wrong: 409, limit: 429 }[result]);
  await startSession(res, organizer.userId);
  res.sendStatus(204);
}));

/** Planul din cerere; dacă nu e bun, răspunde 400 și întoarce undefined. */
async function readDraft(body: unknown, res: Response): Promise<DraftContent | undefined> {
  const artists = await getArtists();
  const draft = parseDraft(body, (artist) => artists.has(artist));
  if (typeof draft !== 'string') return draft;
  res.status(400).json({ error: draft });
  return undefined;
}

/** Analiza planului din formular; nu salvează nimic. */
organizerRoutes.post('/organizer/insights', json, organizing(async (tools, _organizer, req, res) => {
  const draft = await readDraft(req.body, res);
  if (draft) res.json(await tools.insights(draft));
}));

organizerRoutes.post('/organizer/drafts', json, writing(async (tools, organizer, req, res) => {
  const draft = await readDraft(req.body, res);
  if (!draft) return;
  const result = await tools.createDraft(organizer, draft);
  if (result === 'too-many') res.status(409).json({ error: result });
  else res.status(201).json(result);
}));

organizerRoutes.put('/organizer/drafts/:id', json, writing(async (tools, organizer, req, res) => {
  const draft = await readDraft(req.body, res);
  if (draft) res.sendStatus((await tools.updateDraft(organizer, id(req), draft)) ? 204 : 404);
}));

const isJpeg = (data: unknown): data is Buffer => Buffer.isBuffer(data) && data.length > 100 && data.readUIntBE(0, 3) === 0xffd8ff;

// Browserul o micșorează înainte, ceea ce îi scoate și locația din EXIF.
organizerRoutes.put('/organizer/drafts/:id/photo', express.raw({ type: 'image/jpeg', limit: '500kb' }), writing(async (tools, organizer, req, res) => {
  if (!isJpeg(req.body)) return void res.sendStatus(400);
  const result = await tools.setDraftPhoto(organizer, id(req), req.body);
  if (result) res.json(result);
  else res.sendStatus(404);
}));

organizerRoutes.delete('/organizer/drafts/:id/photo', writing(async (tools, organizer, req, res) => {
  res.sendStatus((await tools.setDraftPhoto(organizer, id(req), null)) ? 204 : 404);
}));

/** Imaginea e publică pentru cine îi știe adresa: codul ciornei nu se poate ghici, iar după publicare e afișul evenimentului. */
organizerRoutes.get('/organizer/draft-photos/:id', async (req, res) => {
  const photo = /^[a-f0-9]{24}$/.test(id(req)) && /^[0-9a-f]{8}$/.test(String(req.query['v'])) ? await draftPhoto(id(req)) : undefined;
  if (!photo) return void res.sendStatus(404);
  res.set({ 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
  res.type('image/jpeg').send(photo);
});

organizerRoutes.post('/organizer/drafts/:id/publish', writing(async (tools, organizer, req, res) => {
  const result = await tools.publish(organizer, id(req));
  if (typeof result !== 'string') return void res.status(201).json(result);
  res.status(result === 'missing' ? 404 : 409).json({ error: result });
}));

organizerRoutes.delete('/organizer/published/:id', writing(async (tools, organizer, req, res) => {
  const result = await tools.unpublish(organizer, id(req));
  if (result === 'ok') res.sendStatus(204);
  else res.status(result === 'missing' ? 404 : 409).json({ error: result });
}));

organizerRoutes.delete('/organizer/drafts/:id', writing(async (tools, organizer, req, res) => {
  res.sendStatus((await tools.deleteDraft(organizer, id(req))) ? 204 : 404);
}));

organizerRoutes.post('/organizer/build', json, organizing(async (tools, organizer, req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > MAX_BRIEF) return void res.sendStatus(400);
  const plan = req.body.plan ? await readDraft(req.body.plan, res) : undefined;
  if (req.body.plan && !plan) return;
  const result = await tools.build(organizer, message, plan, locale(req));
  if ('error' in result) res.status(AI_STATUS[result.error]).json(result);
  else res.json(result);
}));

organizerRoutes.post('/organizer/programs/:id/optimize', json, organizing(async (tools, organizer, req, res) => {
  const program = await tools.program(organizer, id(req));
  if (!program) return void res.sendStatus(404);
  const known = new Set(program.sets.map((set) => set.id));
  const fixed: unknown = req.body?.fixed;
  if (!Array.isArray(fixed) || !fixed.every((one) => known.has(one))) return void res.sendStatus(400);
  if (!tools.allowOptimize(organizer)) return void res.sendStatus(429);
  res.json(await tools.optimize(organizer, program, new Set(fixed), locale(req)));
}));

organizerRoutes.post('/organizer/finished/:id/summary', organizing(async (tools, organizer, req, res) => {
  const result = await tools.summary(organizer, id(req), locale(req));
  if (!result) res.sendStatus(404);
  else if (!('error' in result)) res.json(result);
  else res.status(result.error === 'no-data' ? 409 : AI_STATUS[result.error]).json(result);
}));
