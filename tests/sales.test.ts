import { beforeEach, describe, expect, it } from 'vitest';
import { EVENTS } from '@/data/events';
import { PROTO_EVENTS } from '@/data/proto-events';
import { SALES } from '@/data/sales';
import { parseContact } from '@/domain/contact';
import {
  HOLD_MS, SERVICE_FEE, type Sale, SaleError, applyPromo, available, emptyState, enter, isSaleError, reserve, settle, sweep, totals,
} from '@/domain/sales';
import { guestOf, newGuest } from '@/server/sales/buyer';
import { Sales } from '@/server/sales/service';
import { MemorySalesStore } from '@/server/sales/stores';
import type { Order, PaymentGateway, PaymentSession } from '@/server/sales/types';

const sale: Sale = {
  currency: 'RON',
  types: [
    { id: 'a', name: { ro: 'A', en: 'A' }, price: 3333, capacity: 5 },
    { id: 'b', name: { ro: 'B', en: 'B' }, price: 10000, capacity: 2 },
  ],
  promos: { ZECE: { percent: 10, maxUses: 1 }, MARE: { amount: 999999, maxUses: 9 } },
};
const code = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error instanceof SaleError ? error.code : error;
  }
  return 'ok';
};

describe('bani', () => {
  it('adună în bani și rotunjește reducerea o singură dată', () => {
    expect(totals(sale, { a: 1, b: 1 })).toEqual({ subtotal: 13333, discount: 0, fee: 100, total: 13433 });
    expect(totals(sale, { a: 1 }, 'ZECE')).toEqual({ subtotal: 3333, discount: 333, fee: 100, total: 3100 });
  });
  it('reducerea nu trece de preț', () => {
    expect(totals(sale, { a: 1 }, 'MARE')).toEqual({ subtotal: 3333, discount: 3333, fee: 100, total: 100 });
  });
});

it('recunoaște erorile de vânzare create de cealaltă copie a codului', () => {
  const foreign = Object.assign(new Error('sold-out'), { name: 'SaleError', code: 'sold-out' });
  expect(isSaleError(foreign)).toBe(true);
  expect(isSaleError(new SaleError('expired'))).toBe(true);
  expect(isSaleError(new Error('altceva'))).toBe(false);
});

describe('stoc', () => {
  it('nu rezervă mai mult decât există', () => {
    const state = emptyState();
    reserve(sale, state, 'o1', 'u1', { a: 4 }, 0);
    expect(code(() => reserve(sale, state, 'o2', 'u2', { a: 2 }, 0))).toBe('sold-out');
    reserve(sale, state, 'o2', 'u2', { a: 1 }, 0);
    expect(available(sale.types[0]!, state)).toBe(0);
  });
  it('eliberează locurile după zece minute, dar nu și când plata e deschisă', () => {
    const state = emptyState();
    reserve(sale, state, 'o1', 'u1', { a: 2 }, 0);
    reserve(sale, state, 'o2', 'u2', { b: 2 }, 0).locked = true;
    sweep(sale, state, HOLD_MS - 1);
    expect(available(sale.types[0]!, state)).toBe(3);
    sweep(sale, state, HOLD_MS);
    expect(available(sale.types[0]!, state)).toBe(5);
    expect(available(sale.types[1]!, state)).toBe(0);
  });
  it('rezervarea nouă o înlocuiește pe cea veche a aceluiași om', () => {
    const state = emptyState();
    reserve(sale, state, 'o1', 'u1', { a: 5 }, 0);
    reserve(sale, state, 'o2', 'u1', { a: 5 }, 0);
    expect(Object.keys(state.holds)).toEqual(['o2']);
  });
  it('respinge cantități și tipuri greșite', () => {
    for (const items of [{}, { a: 0 }, { a: -1 }, { a: 1.5 }, { a: 7 }, { a: NaN }, { x: 1 }, { a: 5, b: 2 }]) {
      expect(code(() => reserve(sale, emptyState(), 'o', 'u', items, 0))).toBe('bad-items');
    }
  });
  it('vinde o singură dată aceeași rezervare', () => {
    const state = emptyState();
    reserve(sale, state, 'o1', 'u1', { a: 2 }, 0);
    expect(settle(state, 'o1')).toBe(true);
    expect(settle(state, 'o1')).toBe(false);
    expect(state.sold).toEqual({ a: 2 });
  });
});

describe('coduri promo', () => {
  it('nu depășește numărul de utilizări, nici cu rezervări simultane', () => {
    const state = emptyState();
    reserve(sale, state, 'o1', 'u1', { a: 1 }, 0);
    reserve(sale, state, 'o2', 'u2', { a: 1 }, 0);
    applyPromo(sale, state, 'o1', ' zece ');
    applyPromo(sale, state, 'o1', 'ZECE');
    expect(code(() => applyPromo(sale, state, 'o2', 'ZECE'))).toBe('promo-used');
    settle(state, 'o1');
    expect(code(() => applyPromo(sale, state, 'o2', 'ZECE'))).toBe('promo-used');
    expect(code(() => applyPromo(sale, state, 'o2', 'toString'))).toBe('bad-promo');
  });
});

describe('sala de așteptare', () => {
  const big: Sale = { ...sale, waitingRoom: { maxActive: 1 } };
  it('lasă oamenii în ordinea sosirii', () => {
    const state = emptyState();
    expect(enter(big, state, 'u1', 0)).toEqual({ admitted: true });
    expect(enter(big, state, 'u2', 0)).toEqual({ admitted: false, ahead: 0 });
    expect(enter(big, state, 'u3', 0)).toEqual({ admitted: false, ahead: 1 });
    expect(code(() => reserve(big, state, 'o', 'u2', { a: 1 }, 0))).toBe('not-admitted');
    reserve(big, state, 'o', 'u1', { a: 1 }, 1);
    expect(enter(big, state, 'u3', 2)).toEqual({ admitted: false, ahead: 0 });
    expect(enter(big, state, 'u2', 3)).toEqual({ admitted: true });
  });
  it('sare peste cine a plecat', () => {
    const state = emptyState();
    enter(big, state, 'u1', 0);
    enter(big, state, 'u2', 0);
    enter(big, state, 'u3', 50_000);
    expect(enter(big, state, 'u3', 70_000)).toEqual({ admitted: false, ahead: 0 });
  });
  it('fanii simulați pleacă pe rând și nu ocupă locuri', () => {
    const demo: Sale = { ...sale, waitingRoom: { maxActive: 5, demoAhead: 3 } };
    const state = emptyState();
    expect(enter(demo, state, 'u1', 0)).toEqual({ admitted: false, ahead: 3 });
    expect(enter(demo, state, 'u1', 2000)).toEqual({ admitted: false, ahead: 2 });
    expect(enter(demo, state, 'u1', 6000)).toEqual({ admitted: true });
  });
});

describe('datele de contact', () => {
  const good = { email: 'ana@example.com', firstName: 'Ana', lastName: 'Pop', phoneCode: '+40', phone: '712 345 678', country: 'RO', city: 'Cluj-Napoca', region: 'Cluj' };
  it('le curăță și le acceptă pe cele complete', () => {
    expect(parseContact({ ...good, city: '  Cluj-Napoca ', extra: 1 })).toEqual(good);
    expect(parseContact({ ...good, country: 'XX' })).toBeDefined();
  });
  it('respinge orice câmp lipsă sau greșit', () => {
    for (const key of Object.keys(good)) expect(parseContact({ ...good, [key]: ' ' }), key).toBeUndefined();
    for (const wrong of [{ email: 'ana@' }, { phone: '12' }, { phone: '07a2345678' }, { phoneCode: '+999' }, { country: 'ZZ' }, { city: 'x'.repeat(81) }]) {
      expect(parseContact({ ...good, ...wrong })).toBeUndefined();
    }
    expect(parseContact(null)).toBeUndefined();
  });
});

describe('cumpărătorul fără cont', () => {
  it('e recunoscut doar după codul întreg din cookie', () => {
    const guest = newGuest();
    expect(guestOf(`guest=${guest}`)).toBe(`guest-${guest}`);
    for (const header of ['', 'guest=', 'guest=scurt', `guest=${guest}x`]) expect(guestOf(header)).toBeUndefined();
  });
});

describe('datele vânzărilor', () => {
  it('vindem la evenimentele inventate, la cele din prototip și la festivalurile cu preț anunțat, de la prețul afișat și peste minimul Stripe', () => {
    for (const { slug } of PROTO_EVENTS) expect(Object.hasOwn(SALES, slug), slug).toBe(true);
    expect(SALES['beach-please-2027']!.types[0]!.price).toBe(94500);
    // Fără preț anunțat nu avem ce vinde.
    expect(Object.hasOwn(SALES, 'untold-2027')).toBe(false);
    for (const [slug, data] of Object.entries(SALES)) {
      const event = EVENTS.find((e) => e.slug === slug);
      expect(event?.price, slug).toBeTruthy();
      const cheapest = Math.min(...data.types.map((t) => t.price));
      expect(cheapest).toBe(event!.price!.amount * (event!.price!.currency === 'EUR' ? 5 : 1) * 100);
      for (const promo of Object.keys(data.promos)) {
        for (const type of data.types) {
          expect(totals(data, { [type.id]: 1 }, promo).total).toBeGreaterThanOrEqual(200);
        }
      }
    }
  });
});

it('nu mai vinde după ce s-a încheiat evenimentul', async () => {
  const at = (day: string) => new Sales(new MemorySalesStore(), undefined, () => Date.parse(`${day}T12:00:00+02:00`));
  expect(await at('2026-12-18').reserve('bdlp-princess-2026', 'ana', { general: 1 })).toMatch(/^[0-9a-f]+$/);
  await expect(at('2026-12-19').reserve('bdlp-princess-2026', 'ana', { general: 1 })).rejects.toMatchObject({ code: 'closed' });
  await expect(at('2026-12-19').enter('bdlp-princess-2026', 'ana')).rejects.toMatchObject({ code: 'closed' });
});

describe('comenzi', () => {
  const SLUG = 'cartier-live';
  let now: number;
  let store: MemorySalesStore;
  let sessions: Map<string, PaymentSession>;
  let sales: Sales;
  const gateway: PaymentGateway = {
    async create(order: Order) {
      const id = `cs_${order.id}`;
      const session: PaymentSession = {
        id, url: `https://pay/${id}`, status: 'open', orderId: order.id, amount: order.total, currency: 'RON',
      };
      sessions.set(id, session);
      return session;
    },
    async get(id) {
      return sessions.get(id)!;
    },
    async close(id) {
      const session = sessions.get(id)!;
      if (session.status === 'open') session.status = 'closed';
      return session;
    },
  };
  const contact = { email: 'ana@example.com', firstName: 'Ana', lastName: 'Pop', phoneCode: '+40', phone: '712 345 678', country: 'RO', city: 'Cluj-Napoca', region: 'Cluj' };
  const pay = (id: string, user: string, method: 'stripe' | 'demo') =>
    sales.pay(id, user, { contact, news: false, method }, 'Bilete', 'ro');
  const left = async () => {
    const state = await store.state(SLUG);
    sweep(SALES[SLUG]!, state, now);
    return available(SALES[SLUG]!.types[0]!, state);
  };
  const rejects = (promise: Promise<unknown>) => promise.then(() => 'ok', (e: SaleError) => e.code);

  beforeEach(() => {
    now = 1_000_000;
    store = new MemorySalesStore();
    sessions = new Map();
    sales = new Sales(store, gateway, () => now);
  });

  it('50 de cumpărători simultani nu iau mai mult de 8 locuri', async () => {
    const results = await Promise.all(
      Array.from({ length: 50 }, async (_, i) => {
        try {
          const id = await sales.reserve(SLUG, `u${i}`, { general: 1 + (i % 3) });
          await pay(id, `u${i}`, 'demo');
          await sales.payDemo(id, `u${i}`, true);
          return (await sales.order(id, `u${i}`))!.tickets!.length;
        } catch (error) {
          expect((error as SaleError).code).toBe('sold-out');
          return 0;
        }
      }),
    );
    expect(results.reduce((a, b) => a + b, 0)).toBe(8);
    expect((await store.state(SLUG)).sold).toEqual({ general: 8 });
  });

  it('webhook-ul și întoarcerea în pagină emit biletele o singură dată', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 2 });
    expect(await pay(id, 'u1', 'stripe')).toBe(`https://pay/cs_${id}`);
    sessions.get(`cs_${id}`)!.status = 'paid';
    await Promise.all([sales.syncPayment(id), sales.order(id, 'u1'), sales.syncPayment(id)]);
    const order = await sales.order(id, 'u1');
    expect(order).toMatchObject({ status: 'paid', total: 10100 });
    expect(new Set(order!.tickets!.map((t) => t.code)).size).toBe(2);
    expect((await store.state(SLUG)).sold).toEqual({ general: 2 });
  });

  it('la expirare închide întâi plata, apoi eliberează locurile', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 6 });
    await pay(id, 'u1', 'stripe');
    now += HOLD_MS;
    expect(await rejects(sales.reserve(SLUG, 'u2', { general: 3 }))).toBe('sold-out');
    await sales.tick();
    expect(sessions.get(`cs_${id}`)!.status).toBe('closed');
    expect(await left()).toBe(8);
    expect(await sales.order(id, 'u1')).toMatchObject({ status: 'closed' });
    expect((await sales.order(id, 'u1'))!.contact).toBeUndefined();
  });

  it('o plată făcută în ultima clipă câștigă în fața expirării și a renunțării', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 1 });
    await pay(id, 'u1', 'stripe');
    sessions.get(`cs_${id}`)!.status = 'paid';
    now += HOLD_MS * 2;
    await sales.tick();
    await sales.cancel(id, 'u1');
    expect((await sales.order(id, 'u1'))!.status).toBe('paid');
  });

  it('nu eliberează locurile când Stripe nu răspunde', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 6 });
    await pay(id, 'u1', 'stripe');
    now += HOLD_MS;
    const down = new Sales(store, { ...gateway, close: () => Promise.reject(new Error('oprit')) }, () => now);
    await down.tick();
    expect(await left()).toBe(2);
  });

  it('când Stripe refuză plata, rezervarea rămâne și se poate încerca din nou', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 1 });
    const refusing = new Sales(store, { ...gateway, create: () => Promise.reject(new Error('refuzat')) }, () => now);
    const details = { contact, news: false, method: 'stripe' as const };
    expect(await rejects(refusing.pay(id, 'u1', details, 'Bilete', 'ro'))).toBe('payment-unavailable');
    expect(await pay(id, 'u1', 'stripe')).toBe(`https://pay/cs_${id}`);
  });

  it('scoate câte un bilet, păstrează reducerea, iar ultimul închide comanda', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 2 });
    await sales.promo(id, 'u1', 'YEY10');
    expect(await rejects(sales.remove(id, 'altcineva', 'general'))).toBe('expired');
    await sales.remove(id, 'u1', 'general');
    expect(await sales.order(id, 'u1')).toMatchObject({ subtotal: 5000, discount: 500, total: 4500 + SERVICE_FEE });
    expect(await left()).toBe(7);
    await sales.remove(id, 'u1', 'general');
    expect((await sales.order(id, 'u1'))!.status).toBe('closed');
    expect(await left()).toBe(8);
  });

  it('nu mai scoate bilete după ce plata a început', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 2 });
    await pay(id, 'u1', 'stripe');
    expect(await rejects(sales.remove(id, 'u1', 'general'))).toBe('payment-open');
  });

  it('comanda fără cont trece în contul celui care o are, nu și a altcuiva', async () => {
    const id = await sales.reserve(SLUG, 'guest-a', { general: 2 });
    await sales.adopt('guest-b', 'u1', id);
    expect(await sales.order(id, 'u1')).toBeUndefined();
    await sales.adopt('guest-a', 'u1', id);
    expect(await sales.order(id, 'guest-a')).toBeUndefined();
    await pay(id, 'u1', 'demo');
    await sales.payDemo(id, 'u1', true);
    expect(await sales.tickets('u1')).toHaveLength(1);
    expect((await store.state(SLUG)).sold).toEqual({ general: 2 });
  });

  it('refuză o plată cu altă sumă', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 1 });
    await pay(id, 'u1', 'stripe');
    Object.assign(sessions.get(`cs_${id}`)!, { status: 'paid', amount: 1 });
    await expect(sales.syncPayment(id)).rejects.toThrow('nu corespunde');
    expect((await store.order(id))!.status).toBe('open');
  });

  it('nu schimbă totalul după ce plata a început', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 1 });
    await sales.promo(id, 'u1', 'yey10');
    expect((await sales.order(id, 'u1'))!.total).toBe(4600);
    await pay(id, 'u1', 'stripe');
    expect(await rejects(sales.promo(id, 'u1', ''))).toBe('payment-open');
    expect(await rejects(sales.reserve(SLUG, 'u1', { general: 1 }))).toBe('payment-open');
    expect(sessions.get(`cs_${id}`)!.amount).toBe(4600);
  });

  it('comanda altcuiva nu se vede și nu se plătește', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 1 });
    expect(await sales.order(id, 'u2')).toBeUndefined();
    expect(await rejects(pay(id, 'u2', 'demo'))).toBe('expired');
    await sales.cancel(id, 'u2');
    expect((await sales.order(id, 'u1'))!.status).toBe('open');
  });

  it('plata fictivă refuzată păstrează rezervarea, iar una expirată nu vinde', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 1 });
    expect(await rejects(sales.payDemo(id, 'u1', true))).toBe('payment-unavailable');
    await pay(id, 'u1', 'demo');
    await sales.payDemo(id, 'u1', false);
    expect((await sales.order(id, 'u1'))!.status).toBe('open');
    await pay(id, 'u1', 'demo');
    now += HOLD_MS;
    expect(await rejects(sales.payDemo(id, 'u1', true))).toBe('expired');
    expect(await left()).toBe(8);
  });

  it('la ștergerea contului păstrează vânzarea, fără date personale', async () => {
    const id = await sales.reserve(SLUG, 'u1', { general: 1 });
    await pay(id, 'u1', 'demo');
    await sales.payDemo(id, 'u1', true);
    const open = await sales.reserve(SLUG, 'u1', { general: 1 });
    await sales.forget('u1');
    expect(await store.order(id)).toMatchObject({ status: 'paid', userId: '' });
    expect(JSON.stringify([await store.order(id), await store.order(open)])).not.toContain('ana@');
    expect(await left()).toBe(7);
  });
});
