import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express, { type CookieOptions } from 'express';
import { join } from 'node:path';
import { eventToIcs } from '@/domain/calendar';
import { accountRoutes } from '@/server/account-routes';
import { handleGet } from '@/server/api';
import { findEvent } from '@/server/catalog';
import { env } from '@/server/env';
import { sales } from '@/server/sales';
import { feedRoutes } from '@/server/feed-routes';
import { organizerRoutes } from '@/server/organizer-routes';
import { salesRoutes } from '@/server/sales-routes';
import { COOKIES, parseFan, parseLocale } from '@/server/preferences';

const app = express();
const angularApp = new AngularNodeAppEngine();
app.disable('x-powered-by');
app.set('trust proxy', env.trustProxy);

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.production,
  path: '/',
  maxAge: 365 * 24 * 60 * 60 * 1000,
};

app.use(
  express.static(join(import.meta.dirname, '../browser'), {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

// Paginile și API-ul depind de fan, deci CDN-ul nu are voie să le păstreze.
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

// Pe lângă SameSite=Lax: scrierile sunt acceptate doar din paginile noastre.
app.use('/api', (req, res, next) => {
  const site = req.get('sec-fetch-site');
  const foreign = site !== undefined && site !== 'same-origin' && site !== 'none';
  if (foreign && req.method !== 'GET' && req.method !== 'HEAD') res.sendStatus(403);
  else next();
});

// Primele, pentru că opresc scrierile contului demo înaintea celorlalte rute.
app.use('/api', organizerRoutes);
app.use('/api', salesRoutes);
app.use('/api', feedRoutes);
app.use('/api', accountRoutes);

app.post('/api/preferences', express.json({ limit: '1kb' }), (req, res) => {
  const locale = parseLocale(req.body?.locale);
  const fan = parseFan(req.body?.fan);
  if (!locale && !fan) {
    res.sendStatus(400);
    return;
  }
  if (locale) res.cookie(COOKIES.locale, locale, cookieOptions);
  if (fan) res.cookie(COOKIES.fan, fan.id, cookieOptions);
  res.sendStatus(204);
});

app.get('/api/events/:slug/calendar.ics', async (req, res) => {
  const event = await findEvent(req.params.slug);
  if (!event) {
    res.sendStatus(404);
    return;
  }
  const url = new URL(`/evenimente/${event.slug}`, env.publicUrl).href;
  res.attachment(`${event.slug}.ics`);
  res.type('text/calendar; charset=utf-8').send(eventToIcs(event, url, new Date()));
});

app.use('/api', async (req, res) => {
  const result =
    req.method === 'GET'
      ? await handleGet(req.originalUrl, req.headers.cookie ?? '')
      : ({ status: 404 } as const);
  if (result.status === 200) res.json(result.body);
  else res.sendStatus(result.status);
});

app.use((req, res, next) => {
  // În spatele App Hosting, Host poate fi cel intern; Angular randează mereu pentru adresa noastră publică.
  if (env.production) {
    req.headers.host = env.publicUrl.host;
    delete req.headers['x-forwarded-host'];
  }
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  // În producție rolul acesta îl are un worker apelat din afară (Pasul 9).
  setInterval(() => {
    sales()?.tick().catch((error) => console.error('Comenzile expirate nu au fost închise:', error));
  }, 60_000).unref();
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) throw error;
    console.log(`Yey or Ney: http://localhost:${port}`);
  });
}

/** Folosit de Angular CLI (dev-server și build) și de Firebase App Hosting. */
export const reqHandler = createNodeRequestHandler(app);
