import express, { Router, type Request, type Response } from 'express';
import { saleFor } from './published';
import { parseContact } from '@/domain/contact';
import { SaleError, isSaleError } from '@/domain/sales';
import { cookie, cookiesOf } from './account-routes';
import { currentUser } from './api';
import { findEvent } from './catalog';
import { COOKIES, readPreferences } from './preferences';
import { sales, stripe } from './sales';
import { GUEST_MS, buyerOf, newGuest } from './sales/buyer';
import type { Sales } from './sales/service';

function parseItems(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new SaleError('bad-items');
  // Cantitățile sunt verificate de reserve(); aici doar ne asigurăm că sunt numere.
  if (Object.values(value).some((quantity) => typeof quantity !== 'number')) throw new SaleError('bad-items');
  return value as Record<string, number>;
}

/** Merge și fără cont; erorile de vânzare ajung în browser drept 409 cu un cod pe care îl traducem acolo. */
const selling =
  (action: (sales: Sales, buyer: string, req: Request, res: Response) => Promise<void>) =>
  async (req: Request, res: Response) => {
    const shop = sales();
    if (!shop) return void res.sendStatus(404);
    const orderId = req.params['id'];
    const user = await currentUser(cookiesOf(req));
    let buyer = await buyerOf(shop, user, cookiesOf(req), typeof orderId === 'string' ? orderId : undefined);
    if (!buyer) {
      const guest = newGuest();
      res.cookie(COOKIES.guest, guest, { ...cookie, maxAge: GUEST_MS });
      buyer = `guest-${guest}`;
    }
    try {
      await action(shop, buyer, req, res);
    } catch (error) {
      if (!isSaleError(error)) throw error;
      res.status(409).json({ code: error.code });
    }
  };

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

salesRoutes.post('/sales/:slug/enter', selling(async (sales, buyer, req, res) => {
  res.json(await sales.enter(param(req, 'slug'), buyer));
}));

salesRoutes.post('/sales/:slug/reserve', json, selling(async (sales, buyer, req, res) => {
  res.json({ order: await sales.reserve(param(req, 'slug'), buyer, parseItems(req.body?.items)) });
}));

salesRoutes.post('/orders/:id/promo', json, selling(async (sales, buyer, req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 40) : '';
  await sales.promo(param(req, 'id'), buyer, code);
  res.sendStatus(204);
}));

salesRoutes.post('/orders/:id/remove', json, selling(async (sales, buyer, req, res) => {
  await sales.remove(param(req, 'id'), buyer, String(req.body?.type));
  res.sendStatus(204);
}));

salesRoutes.post('/orders/:id/pay', json, selling(async (sales, buyer, req, res) => {
  if (req.body?.terms !== true || req.body?.noRefund !== true) return void res.sendStatus(400);
  const contact = parseContact(req.body?.contact);
  if (!contact) throw new SaleError('bad-contact');
  // Plata fictivă există doar cât timp nu avem o cheie Stripe.
  const method = stripe() ? 'stripe' : 'demo';
  const id = param(req, 'id');
  const { locale } = readPreferences(req.headers.cookie ?? '');
  const order = await sales.order(id, buyer);
  if (!order) return void res.sendStatus(404);
  const event = await findEvent(order.slug);
  const names = saleFor(order.slug)!.types
    .filter((type) => order.items[type.id])
    .map((type) => `${order.items[type.id]} × ${type.name[locale]}`);
  const url = await sales.pay(
    id, buyer, { contact, news: req.body?.news === true, method },
    `${event!.title}: ${names.join(', ')}`, locale,
  );
  res.json({ url });
}));

salesRoutes.post('/orders/:id/demo-payment', json, selling(async (sales, buyer, req, res) => {
  await sales.payDemo(param(req, 'id'), buyer, req.body?.approved === true);
  res.sendStatus(204);
}));

salesRoutes.delete('/orders/:id', selling(async (sales, buyer, req, res) => {
  await sales.cancel(param(req, 'id'), buyer);
  res.sendStatus(204);
}));
