import { randomBytes } from 'node:crypto';
import { saleFor } from '../published';
import {
  SaleError,
  type Admission,
  type Items,
  type Promo,
  applyPromo,
  cleanPromo,
  enter,
  removeTicket,
  reserve,
  settle,
  sweep,
  totals,
} from '@/domain/sales';
import { findEvent, hasEnded } from '../catalog';
import type { Contact } from '@/domain/contact';
import type { Order, PaymentGateway, RewardCodes, SalesStore } from './types';

export type PaymentMethod = 'stripe' | 'demo';

const saleOf = (slug: string) => {
  const sale = saleFor(slug);
  if (!sale) throw new SaleError('closed');
  return sale;
};

/** Vânzarea se închide odată cu evenimentul. */
async function openSale(slug: string, now: number) {
  const sale = saleOf(slug);
  const event = await findEvent(slug);
  if (!event || hasEnded(event, new Date(now))) throw new SaleError('closed');
  return sale;
}

/** Un cod personal din puncte se adaugă temporar la codurile vânzării. */
const withReward = (sale: ReturnType<typeof saleOf>, code: string, reward?: Promo) =>
  reward && !Object.hasOwn(sale.promos, code) ? { ...sale, promos: { ...sale.promos, [code]: reward } } : sale;

const newId = (bytes: number) => randomBytes(bytes).toString('hex');

export class Sales {
  /** Codurile de reducere luate pe puncte; fără ele merg doar codurile organizatorului. */
  rewards?: RewardCodes;

  constructor(
    readonly store: SalesStore,
    /** undefined când nu există o cheie Stripe de test. */
    readonly gateway?: PaymentGateway,
    private readonly now: () => number = Date.now,
  ) {}

  async enter(slug: string, userId: string): Promise<Admission> {
    const sale = await openSale(slug, this.now());
    return this.store.transact(slug, undefined, (state) => ({
      result: enter(sale, state, userId, this.now()),
    }));
  }

  async reserve(slug: string, userId: string, items: Items): Promise<string> {
    const sale = await openSale(slug, this.now());
    const id = newId(12);
    return this.store.transact(slug, undefined, (state) => {
      const now = this.now();
      const hold = reserve(sale, state, id, userId, items, now);
      const order: Order = {
        id, userId, slug,
        items: hold.items,
        currency: sale.currency,
        status: 'open',
        createdAt: now,
        until: hold.until,
        ...totals(sale, hold.items),
      };
      return { result: id, order };
    });
  }

  /** Comanda cumpărătorului, cu plata Stripe verificată dacă e cazul. */
  async order(id: string, userId: string): Promise<Order | undefined> {
    const order = await this.store.order(id);
    if (!order || order.userId !== userId) return undefined;
    if (order.status !== 'open') return order;
    if (order.payment?.kind === 'stripe') {
      const { gateway } = this;
      const { session } = order.payment;
      if (gateway) {
        await this.sync(order, order.until > this.now() ? await gateway.get(session) : await gateway.close(session));
      }
    } else if (await this.lapsed(order)) await this.close(order);
    return this.store.order(id);
  }

  async promo(id: string, userId: string, code: string): Promise<void> {
    const clean = cleanPromo(code);
    const reward = clean && this.rewards ? await this.rewards.find(clean, userId) : undefined;
    await this.change(id, userId, (state, order) => {
      const sale = withReward(saleOf(order.slug), clean, reward);
      applyPromo(sale, state, id, code);
      const { promo } = state.holds[id]!;
      const changed = { ...order, ...totals(sale, order.items, promo) };
      delete changed.promo;
      if (promo) changed.promo = promo;
      return changed;
    });
  }

  /** Scoate un bilet; fără niciun bilet rămas, comanda se închide. */
  async remove(id: string, userId: string, type: string): Promise<void> {
    const known = await this.store.order(id);
    const count = Object.values(known?.items ?? {}).reduce((sum, quantity) => sum + quantity, 0);
    if (known && count === 1 && known.items[type]) return this.cancel(id, userId);
    const code = known?.promo ?? '';
    const reward = code && this.rewards ? await this.rewards.find(code, userId) : undefined;
    await this.change(id, userId, (state, order) => {
      removeTicket(state, id, type);
      const { items } = state.holds[id]!;
      return { ...order, items, ...totals(withReward(saleOf(order.slug), code, reward), items, order.promo) };
    });
  }

  /** Mută comenzile vizitatorului în contul cu care tocmai s-a autentificat. */
  async adopt(guestId: string, userId: string, orderId?: string): Promise<void> {
    const one = orderId ? await this.store.order(orderId) : undefined;
    for (const { id, slug } of orderId ? (one ? [one] : []) : await this.store.byUser(guestId)) {
      if (one && one.userId !== guestId) continue;
      await this.store.transact(slug, id, (state, order) => {
        if (order?.userId !== guestId) return { result: undefined };
        const hold = state.holds[id];
        if (hold) hold.userId = userId;
        return { result: undefined, order: { ...order, userId } };
      });
    }
  }

  /** Pornește plata și întoarce adresa la care continuă cumpărătorul. */
  async pay(
    id: string,
    userId: string,
    details: { contact: Contact; news: boolean; method: PaymentMethod },
    description: string,
    locale: 'ro' | 'en',
  ): Promise<string> {
    const { contact, news, method } = details;
    if (method === 'stripe' && !this.gateway) throw new SaleError('payment-unavailable');
    const ready = await this.change(id, userId, (_state, order) => ({
      ...order,
      contact,
      consents: { terms: this.now(), noRefund: this.now(), news },
      ...(method === 'demo' && { payment: { kind: 'demo' as const } }),
    }));
    if (method === 'demo') return `/comanda/${id}/plata`;

    const session = await this.gateway!.create(ready, description, locale).catch((error: unknown) => {
      // Detaliile rămân în jurnalul serverului; cumpărătorul păstrează rezervarea și poate încerca din nou.
      console.error('Stripe nu a deschis plata:', error instanceof Error ? error.message : error);
      throw new SaleError('payment-unavailable');
    });
    try {
      await this.change(id, userId, (state, order) => {
        if (order.total !== session.amount) throw new SaleError('expired');
        state.holds[id]!.locked = true;
        return { ...order, payment: { kind: 'stripe', session: session.id, url: session.url } };
      });
    } catch (error) {
      // Rezervarea a expirat sau s-a schimbat; sesiunea abia creată nu mai are voie să fie plătită.
      const current = await this.store.order(id);
      const same = current?.payment?.kind === 'stripe' && current.payment.session === session.id;
      if (!same) await this.gateway!.close(session.id);
      else return session.url;
      throw error;
    }
    return session.url;
  }

  /** Plata fictivă: nu cere și nu primește date de card. */
  async payDemo(id: string, userId: string, approved: boolean): Promise<void> {
    await this.change(id, userId, (state, order) => {
      if (order.payment?.kind !== 'demo') throw new SaleError('payment-unavailable');
      if (!approved) {
        delete order.payment;
        return order;
      }
      settle(state, id);
      return this.paid(order);
    });
    await this.useReward(id);
  }

  /** După plată, codul personal din puncte nu mai poate fi folosit. */
  private async useReward(id: string): Promise<void> {
    const order = await this.store.order(id);
    if (order?.status !== 'paid' || !order.promo || !this.rewards) return;
    if (!Object.hasOwn(saleOf(order.slug).promos, order.promo)) await this.rewards.redeem(order.promo, id);
  }

  /** Renunță la comandă și eliberează locurile; o plată deja făcută câștigă. */
  async cancel(id: string, userId: string): Promise<void> {
    const order = await this.store.order(id);
    if (!order || order.userId !== userId || order.status !== 'open') return;
    if (order.payment?.kind === 'stripe') {
      if (!this.gateway) throw new SaleError('payment-unavailable');
      await this.sync(order, await this.gateway.close(order.payment.session));
    } else await this.close(order);
  }

  /** Apelată de webhook, care poate veni de mai multe ori sau înaintea cumpărătorului. */
  async syncPayment(id: string): Promise<void> {
    const order = await this.store.order(id);
    if (order?.payment?.kind !== 'stripe' || !this.gateway) return;
    await this.sync(order, await this.gateway.get(order.payment.session));
  }

  /** Rulează la fiecare minut: închide comenzile expirate și eliberează locurile. */
  async tick(): Promise<void> {
    for (const order of await this.store.open()) {
      if (order.until > this.now()) continue;
      try {
        await this.cancel(order.id, order.userId);
      } catch (error) {
        // Fără răspuns de la Stripe, locurile rămân blocate: mai bine nevândute decât vândute de două ori.
        console.error(`Comanda ${order.id} nu a putut fi închisă:`, error instanceof Error ? error.message : error);
      }
    }
  }

  async tickets(userId: string): Promise<Order[]> {
    return (await this.store.byUser(userId))
      .filter((order) => order.status === 'paid')
      .sort((a, b) => b.paidAt! - a.paidAt!);
  }

  /** La ștergerea contului: comenzile deschise se închid, cele plătite rămân fără date personale. */
  async forget(userId: string): Promise<void> {
    for (const order of await this.store.byUser(userId)) {
      await this.cancel(order.id, userId);
      await this.store.transact(order.slug, order.id, (_state, latest) => {
        const order = { ...latest!, userId: '' };
        delete order.contact;
        return { result: undefined, order };
      });
    }
  }

  private paid(order: Order): Order {
    const tickets = Object.entries(order.items).flatMap(([type, quantity]) =>
      Array.from({ length: quantity }, () => ({ type, code: newId(12) })),
    );
    return { ...order, status: 'paid', paidAt: this.now(), tickets };
  }

  private async lapsed(order: Order): Promise<boolean> {
    return order.until <= this.now() || !(await this.store.state(order.slug)).holds[order.id];
  }

  private close(order: Order): Promise<void> {
    return this.store.transact(order.slug, order.id, (state, latest) => {
      // O plată începută sau terminată între timp nu se anulează de aici.
      if (latest?.status !== 'open' || latest.payment?.kind === 'stripe') return { result: undefined };
      return { result: undefined, order: this.released(state, latest) };
    });
  }

  private released(state: Parameters<typeof settle>[0], order: Order): Order {
    delete state.holds[order.id];
    const closed: Order = { ...order, status: 'closed' };
    delete closed.contact;
    return closed;
  }

  /** Aduce comanda la starea plății. Sigur de apelat de oricâte ori. */
  private async sync(order: Order, session: Awaited<ReturnType<PaymentGateway['get']>>): Promise<void> {
    await this.store.transact(order.slug, order.id, (state, latest) => {
      const ours = latest?.payment?.kind === 'stripe' && latest.payment.session === session.id;
      if (!latest || !ours || latest.status !== 'open' || session.status === 'open') {
        return { result: undefined };
      }
      if (session.status === 'closed') return { result: undefined, order: this.released(state, latest) };
      const matches =
        session.orderId === latest.id && session.amount === latest.total && session.currency === latest.currency;
      if (!matches || !settle(state, latest.id)) {
        throw new Error(`Plata ${session.id} nu corespunde comenzii ${latest.id}.`);
      }
      return { result: undefined, order: this.paid(latest) };
    });
    await this.useReward(order.id);
  }

  /** Schimbă o comandă încă rezervată și neplătită a utilizatorului. */
  private async change(
    id: string,
    userId: string,
    update: (state: Parameters<typeof settle>[0], order: Order) => Order,
  ): Promise<Order> {
    const known = await this.store.order(id);
    if (!known || known.userId !== userId) throw new SaleError('expired');
    const sale = saleOf(known.slug);
    return this.store.transact(known.slug, id, (state, order) => {
      sweep(sale, state, this.now());
      const hold = state.holds[id];
      if (!order || order.status !== 'open' || !hold) throw new SaleError('expired');
      if (hold.locked) throw new SaleError('payment-open');
      const changed = update(state, order);
      return { result: changed, order: changed };
    });
  }
}
