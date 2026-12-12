import { createHash } from 'node:crypto';
import Stripe from 'stripe';
import type { Order, PaymentGateway, PaymentSession } from './types';

const THIRTY_ONE_MINUTES = 31 * 60 * 1000;

function toSession(session: Stripe.Checkout.Session): PaymentSession {
  return {
    id: session.id,
    url: session.url ?? '',
    status:
      session.payment_status === 'paid' ? 'paid' : session.status === 'open' ? 'open' : 'closed',
    orderId: session.metadata?.['order'] ?? '',
    amount: session.amount_total ?? 0,
    currency: (session.currency ?? '').toUpperCase(),
  };
}

export class StripeGateway implements PaymentGateway {
  private readonly stripe: Stripe;

  constructor(
    key: string,
    private readonly origin: string,
    private readonly webhookSecret?: string,
    config?: Stripe.StripeConfig,
  ) {
    this.stripe = new Stripe(key, config);
  }

  async create(order: Order, description: string, locale: 'ro' | 'en') {
    const back = `${this.origin}/comanda/${order.id}`;
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: 'payment',
      // Managed Payments e pentru produse digitale; noi vindem acces la evenimente.
      managed_payments: { enabled: false },
      // Doar plăți confirmate pe loc: locurile nu pot aștepta zile un transfer bancar.
      allowed_payment_method_types: ['card'],
      adaptive_pricing: { enabled: false },
      locale,
      customer_email: order.contact!.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: order.currency.toLowerCase(),
            unit_amount: order.total,
            product_data: { name: description },
          },
        },
      ],
      metadata: { order: order.id },
      // Minimul Stripe este 30 de minute; la zece minute închidem noi sesiunea.
      expires_at: Math.ceil((order.until + THIRTY_ONE_MINUTES) / 1000),
      success_url: back,
      cancel_url: back,
    };
    // Aceeași comandă trimisă de două ori primește aceeași sesiune.
    const idempotencyKey = createHash('sha256').update(JSON.stringify(params)).digest('hex');
    return toSession(await this.stripe.checkout.sessions.create(params, { idempotencyKey }));
  }

  async get(id: string) {
    return toSession(await this.stripe.checkout.sessions.retrieve(id));
  }

  async close(id: string) {
    const session = await this.get(id);
    if (session.status !== 'open') return session;
    try {
      return toSession(await this.stripe.checkout.sessions.expire(id));
    } catch (error) {
      // Plătită chiar acum: Stripe refuză închiderea, iar noi citim rezultatul.
      const latest = await this.get(id);
      if (latest.status === 'open') throw error;
      return latest;
    }
  }

  /** Comanda din eveniment sau undefined când nu ne privește. Aruncă la semnătură greșită. */
  orderFromWebhook(body: Buffer, signature: string): string | undefined {
    if (!this.webhookSecret) throw new Error('Lipsește STRIPE_WEBHOOK_SECRET.');
    const event = this.stripe.webhooks.constructEvent(body, signature, this.webhookSecret);
    return event.type === 'checkout.session.completed' || event.type === 'checkout.session.expired'
      ? event.data.object.metadata?.['order']
      : undefined;
  }
}
