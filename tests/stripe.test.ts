import Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { StripeGateway } from '@/server/sales/stripe';
import type { Order } from '@/server/sales/types';

const SECRET = 'whsec_test';
const order: Order = {
  id: 'abc', userId: 'u1', slug: 'cartier-live', items: { general: 2 }, currency: 'RON', status: 'open',
  createdAt: 0, until: 1_800_000_000_000, subtotal: 10000, discount: 1000, fee: 0, total: 9000,
  contact: { email: 'ana@example.com', firstName: 'Ana', lastName: 'Pop', phoneCode: '+40', phone: '712 345 678', country: 'RO', city: 'Cluj-Napoca', region: 'Cluj' },
};

/** Stripe fals: ține minte cererile și răspunde pe rând cu ce i se dă. */
function fake(...answers: { status?: number; body: object }[]) {
  const calls: { method: string; path: string; body: URLSearchParams; key: string | null }[] = [];
  const request = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      method: init!.method!,
      path: new URL(String(url)).pathname,
      body: new URLSearchParams(String(init!.body ?? '')),
      key: new Headers(init!.headers).get('idempotency-key'),
    });
    const answer = answers.shift()!;
    return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 });
  };
  const gateway = new StripeGateway('sk_test_x', 'https://yey.test', SECRET, {
    httpClient: Stripe.createFetchHttpClient(request as typeof fetch),
    maxNetworkRetries: 0,
  });
  return { gateway, calls };
}

const session = (changes: object = {}) => ({
  id: 'cs_1', object: 'checkout.session', url: 'https://checkout.stripe.com/c/cs_1', status: 'open',
  payment_status: 'unpaid', amount_total: 9000, currency: 'ron', metadata: { order: 'abc' }, ...changes,
});

describe('StripeGateway', () => {
  it('cere totalul calculat de noi, doar cu cardul, și revine la comandă', async () => {
    const { gateway, calls } = fake({ body: session() }, { body: session() });
    expect(await gateway.create(order, 'Bilete', 'ro')).toEqual({
      id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1', status: 'open', orderId: 'abc', amount: 9000, currency: 'RON',
    });
    const sent = Object.fromEntries(calls[0]!.body);
    expect(sent).toMatchObject({
      mode: 'payment',
      'managed_payments[enabled]': 'false',
      'allowed_payment_method_types[0]': 'card',
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][unit_amount]': '9000',
      'line_items[0][price_data][currency]': 'ron',
      'metadata[order]': 'abc',
      success_url: 'https://yey.test/comanda/abc',
    });
    await gateway.create(order, 'Bilete', 'ro');
    expect(calls[1]!.key).toBe(calls[0]!.key);
  });

  it('nu pierde o plată făcută chiar în clipa închiderii', async () => {
    const { gateway, calls } = fake(
      { body: session() },
      { status: 400, body: { error: { type: 'invalid_request_error', message: 'complete' } } },
      { body: session({ status: 'complete', payment_status: 'paid' }) },
    );
    expect((await gateway.close('cs_1')).status).toBe('paid');
    expect(calls[1]!.path).toBe('/v1/checkout/sessions/cs_1/expire');
  });

  it('aruncă dacă sesiunea nu a putut fi închisă', async () => {
    const { gateway } = fake(
      { body: session() }, { status: 500, body: { error: { message: 'x' } } }, { body: session() },
    );
    await expect(gateway.close('cs_1')).rejects.toThrow();
  });

  it('acceptă doar webhook-uri semnate de Stripe', () => {
    const { gateway } = fake();
    const body = JSON.stringify({
      id: 'evt_1', object: 'event', type: 'checkout.session.completed', data: { object: session() },
    });
    const header = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
    expect(gateway.orderFromWebhook(Buffer.from(body), header)).toBe('abc');
    expect(() => gateway.orderFromWebhook(Buffer.from(body.replace('abc', 'abd')), header)).toThrow();
    expect(() => gateway.orderFromWebhook(Buffer.from(body), '')).toThrow();
  });
});
