import type { Contact } from '@/domain/contact';
import type { Items, Promo, SaleState, Totals } from '@/domain/sales';

export interface Order extends Totals {
  id: string;
  /** Contul sau, la cumpărătorii fără cont, codul vizitatorului. Gol după ce cumpărătorul și-a șters contul. */
  userId: string;
  slug: string;
  items: Items;
  promo?: string;
  currency: 'RON';
  status: 'open' | 'paid' | 'closed';
  createdAt: number;
  /** Până când sunt ținute locurile. */
  until: number;
  contact?: Contact;
  /** Când au fost acceptate condițiile și dacă vrea noutăți de la organizator. */
  consents?: { terms: number; noRefund: number; news: boolean };
  payment?: { kind: 'demo' } | { kind: 'stripe'; session: string; url: string };
  paidAt?: number;
  tickets?: { type: string; code: string }[];
}

export interface SalesStore {
  /**
   * Citește starea vânzării și comanda, apoi scrie atomic ce a schimbat `change`.
   * Funcția poate rula de mai multe ori, deci nu are voie să facă altceva.
   */
  transact<T>(
    slug: string,
    orderId: string | undefined,
    change: (state: SaleState, order: Order | undefined) => { result: T; order?: Order },
  ): Promise<T>;
  state(slug: string): Promise<SaleState>;
  order(id: string): Promise<Order | undefined>;
  byUser(userId: string): Promise<Order[]>;
  paidFor(slug: string): Promise<Order[]>;
  open(): Promise<Order[]>;
}

/** Coduri personale, de o singură folosință, luate pe puncte. */
export interface RewardCodes {
  /** Reducerea codului, dacă e al cumpărătorului și nefolosit. */
  find(code: string, userId: string): Promise<Promo | undefined>;
  /** Marchează codul ca folosit de comanda plătită. */
  redeem(code: string, orderId: string): Promise<void>;
}

export interface PaymentSession {
  id: string;
  url: string;
  status: 'open' | 'paid' | 'closed';
  orderId: string;
  amount: number;
  currency: string;
}

/** Stripe Checkout văzut de server; în teste este înlocuit. */
export interface PaymentGateway {
  create(order: Order, description: string, locale: 'ro' | 'en'): Promise<PaymentSession>;
  get(id: string): Promise<PaymentSession>;
  /** Închide sesiunea. Dacă a fost plătită între timp, rămâne „paid”. */
  close(id: string): Promise<PaymentSession>;
}
