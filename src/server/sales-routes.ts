import express, { Router, type Request, type Response } from 'express';
import { SALES } from '@/data/sales';
import { SaleError, isSaleError } from '@/domain/sales';
import { withUser } from './account-routes';
import type { UserRecord } from './accounts/types';
import { findEvent } from './catalog';
import { readPreferences } from './preferences';
import { sales, stripe } from './sales';
import type { Sales } from './sales/service';
import type { Contact } from './sales/types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;

function parseContact(value: unknown): Contact {
  const body = (value ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof body[key] === 'string' ? body[key].trim() : '');
  const contact = { name: text('name'), email: text('email'), phone: text('phone') };
  const valid =
    contact.name.length >= 2 && contact.name.length <= 80 &&
    contact.email.length <= 120 && EMAIL.test(contact.email) &&
    (!contact.phone || PHONE.test(contact.phone));
  if (!valid) throw new SaleError('bad-contact');
  return contact;
}

function parseItems(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new SaleError('bad-items');
  // Cantitățile sunt verificate de reserve(); aici doar ne asigurăm că sunt numere.
  if (Object.values(value).some((quantity) => typeof quantity !== 'number')) throw new SaleError('bad-items');
  return value as Record<string, number>;
}

/** Cere cont; erorile de vânzare ajung în browser drept 409 cu un cod pe care îl traducem acolo. */
const selling = (action: (sales: Sales, user: UserRecord, req: Request, res: Response) => Promise<void>) =>
  withUser(async (user, req, res) => {
    try {
      await action(sales()!, user, req, res);
    } catch (error) {
      if (!isSaleError(error)) throw error;
      res.status(409).json({ code: error.code });
    }
  });

export const salesRoutes = Router();
const json = express.json({ limit: '4kb' });
const param = (req: Request, name: string) => String(req.params[name]);

// Semnătura Stripe se verifică pe corpul brut, deci ruta stă înaintea oricărui parser JSON.
salesRoutes.post('/stripe/webhook', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => {
  const gateway = stripe();
  if (!gateway) return void res.sendStatus(404);
  let orderId: string | undefined;
  try {
    orderId = gateway.orderFromWebhook(req.body, req.get('stripe-signature') ?? '');
  } catch {
    return void res.sendStatus(400);
  }
  // O eroare aici întoarce 500, iar Stripe încearcă din nou.
  if (orderId) await sales()?.syncPayment(orderId);
  res.sendStatus(204);
});

salesRoutes.post('/sales/:slug/enter', selling(async (sales, user, req, res) => {
  res.json(await sales.enter(param(req, 'slug'), user.id));
}));

salesRoutes.post('/sales/:slug/reserve', json, selling(async (sales, user, req, res) => {
  res.json({ order: await sales.reserve(param(req, 'slug'), user.id, parseItems(req.body?.items)) });
}));

salesRoutes.post('/orders/:id/promo', json, selling(async (sales, user, req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 40) : '';
  await sales.promo(param(req, 'id'), user.id, code);
  res.sendStatus(204);
}));

salesRoutes.post('/orders/:id/pay', json, selling(async (sales, user, req, res) => {
  const method = (['stripe', 'demo'] as const).find((known) => known === req.body?.method);
  if (!method || req.body?.terms !== true) return void res.sendStatus(400);
  const contact = parseContact(req.body?.contact);
  const id = param(req, 'id');
  const { locale } = readPreferences(req.headers.cookie ?? '');
  const order = await sales.order(id, user.id);
  if (!order) return void res.sendStatus(404);
  const event = await findEvent(order.slug);
  const names = SALES[order.slug]!.types
    .filter((type) => order.items[type.id])
    .map((type) => `${order.items[type.id]} × ${type.name[locale]}`);
  const url = await sales.pay(
    id, user.id, { contact, news: req.body?.news === true, method },
    `${event!.title}: ${names.join(', ')}`, locale,
  );
  res.json({ url });
}));

salesRoutes.post('/orders/:id/demo-payment', json, selling(async (sales, user, req, res) => {
  await sales.payDemo(param(req, 'id'), user.id, req.body?.approved === true);
  res.sendStatus(204);
}));

salesRoutes.delete('/orders/:id', selling(async (sales, user, req, res) => {
  await sales.cancel(param(req, 'id'), user.id);
  res.sendStatus(204);
}));
