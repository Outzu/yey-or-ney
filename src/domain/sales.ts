/*
 * Regulile vânzării de bilete: stoc, rezervări, sală de așteptare și coduri promo.
 * Funcțiile schimbă starea primită; cine le apelează le rulează într-o tranzacție,
 * deci două cumpărări simultane nu pot lua același loc. Banii sunt mereu în bani (1 RON = 100).
 */

export interface TicketType {
  id: string;
  name: { ro: string; en: string };
  price: number;
  capacity: number;
  /** Ce include biletul, scris de organizator. */
  details?: string;
}

export interface Promo {
  percent?: number;
  amount?: number;
  maxUses: number;
}

export interface Sale {
  currency: 'RON';
  types: TicketType[];
  promos: Readonly<Record<string, Promo>>;
  /** Câte bilete poate lua un om într-o comandă; fără el, MAX_TICKETS. */
  maxTickets?: number;
  /** Momentul (ms) de la care se pot rezerva bilete; până atunci vânzarea se vede, dar nu rezervă nimeni. */
  opensAt?: number;
  /** Regulamentul organizatorului, pe care cumpărătorul îl acceptă odată cu termenii. */
  rules?: string;
  /** Doar la evenimentele mari. */
  waitingRoom?: {
    /** Câți oameni aleg bilete în același timp. */
    maxActive: number;
    /** Fani simulați puși în față, ca sala să poată fi văzută și de unul singur. */
    demoAhead?: number;
  };
}

/** Câte bilete din fiecare tip. */
export type Items = Record<string, number>;

export interface Hold {
  userId: string;
  items: Items;
  promo?: string;
  until: number;
  /** Plata e deschisă la Stripe: locurile se eliberează abia după ce sesiunea de plată e închisă. */
  locked?: boolean;
}

export interface SaleState {
  sold: Record<string, number>;
  promoUsed: Record<string, number>;
  holds: Record<string, Hold>;
  /** Cine poate alege bilete acum și până când. */
  active: Record<string, number>;
  waiting: { id: string; until: number }[];
}

export const HOLD_MS = 10 * 60 * 1000;
export const MAX_TICKETS = 6;
/** Limita pe comandă a unei vânzări: a organizatorului, dar niciodată peste a noastră. */
export const maxTickets = (sale: Pick<Sale, 'maxTickets'>) => Math.min(MAX_TICKETS, Math.max(1, sale.maxTickets ?? MAX_TICKETS));
/** Comisionul platformei, o dată pe comandă. Reducerile nu îl ating, iar organizatorul nu îl primește. */
export const SERVICE_FEE = 100;
/** Cine închide pagina își pierde locul la rând după un minut. */
const WAITING_MS = 60 * 1000;
const DEMO = 'demo-';

export type SaleErrorCode =
  | 'closed' | 'not-open' | 'not-admitted' | 'bad-items' | 'sold-out' | 'payment-open'
  | 'expired' | 'bad-promo' | 'promo-used' | 'bad-contact' | 'payment-unavailable';

export class SaleError extends Error {
  constructor(readonly code: SaleErrorCode) {
    super(code);
    this.name = 'SaleError';
  }
}

/**
 * După nume, nu cu instanceof: API-ul și randarea sunt pachete separate, fiecare cu clasa ei,
 * iar serviciul de vânzări este împărțit între ele.
 */
export const isSaleError = (error: unknown): error is SaleError =>
  error instanceof Error && error.name === 'SaleError';

export const emptyState = (): SaleState => ({
  sold: {}, promoUsed: {}, holds: {}, active: {}, waiting: [],
});

/** Elimină ce a expirat și cheamă următorii oameni din sala de așteptare. */
export function sweep(sale: Sale, state: SaleState, now: number): void {
  for (const [id, hold] of Object.entries(state.holds)) {
    if (!hold.locked && hold.until <= now) delete state.holds[id];
  }
  for (const [id, until] of Object.entries(state.active)) {
    if (until <= now) delete state.active[id];
  }
  state.waiting = state.waiting.filter((entry) => entry.until > now);
  const max = sale.waitingRoom?.maxActive ?? Infinity;
  while (Object.keys(state.active).length < max) {
    const first = state.waiting[0];
    if (!first || first.id.startsWith(DEMO)) break;
    state.waiting.shift();
    state.active[first.id] = now + HOLD_MS;
  }
}

export type Admission = { admitted: true } | { admitted: false; ahead: number };

/** Intră la rând sau confirmă că omul încă așteaptă. */
export function enter(sale: Sale, state: SaleState, userId: string, now: number): Admission {
  sweep(sale, state, now);
  if (!sale.waitingRoom || state.active[userId]) return { admitted: true };
  const waiting = state.waiting.find((entry) => entry.id === userId);
  if (waiting) waiting.until = now + WAITING_MS;
  else {
    for (let i = 0; i < (sale.waitingRoom.demoAhead ?? 0); i++) {
      state.waiting.push({ id: `${DEMO}${userId}-${i}`, until: now + (i + 1) * 2000 });
    }
    state.waiting.push({ id: userId, until: now + WAITING_MS });
  }
  sweep(sale, state, now);
  if (state.active[userId]) return { admitted: true };
  return { admitted: false, ahead: state.waiting.findIndex((entry) => entry.id === userId) };
}

export function available(type: TicketType, state: SaleState): number {
  const held = Object.values(state.holds).reduce((sum, hold) => sum + (hold.items[type.id] ?? 0), 0);
  return Math.max(0, type.capacity - (state.sold[type.id] ?? 0) - held);
}

/** Ține locurile zece minute. Omul are cel mult o rezervare pe eveniment; cea nouă o înlocuiește. */
export function reserve(
  sale: Sale, state: SaleState, orderId: string, userId: string, items: Items, now: number,
): Hold {
  sweep(sale, state, now);
  if (sale.opensAt && now < sale.opensAt) throw new SaleError('not-open');
  if (sale.waitingRoom && !state.active[userId]) throw new SaleError('not-admitted');
  const wanted = Object.entries(items).filter(([, quantity]) => quantity !== 0);
  const total = wanted.reduce((sum, [, quantity]) => sum + quantity, 0);
  const valid = wanted.every(
    ([id, quantity]) => Number.isInteger(quantity) && quantity > 0 && sale.types.some((t) => t.id === id),
  );
  if (!valid || total < 1 || total > maxTickets(sale)) throw new SaleError('bad-items');
  for (const [id, hold] of Object.entries(state.holds)) {
    if (hold.userId !== userId) continue;
    if (hold.locked) throw new SaleError('payment-open');
    delete state.holds[id];
  }
  for (const [id, quantity] of wanted) {
    if (available(sale.types.find((t) => t.id === id)!, state) < quantity) throw new SaleError('sold-out');
  }
  delete state.active[userId];
  const hold: Hold = { userId, items: Object.fromEntries(wanted), until: now + HOLD_MS };
  state.holds[orderId] = hold;
  return hold;
}

/** Scoate un bilet dintr-o rezervare neplătită. Ultimul nu se scoate așa: comanda se anulează. */
export function removeTicket(state: SaleState, orderId: string, typeId: string): void {
  const hold = state.holds[orderId];
  if (!hold || hold.locked) throw new SaleError('expired');
  const count = Object.hasOwn(hold.items, typeId) ? hold.items[typeId]! : 0;
  const total = Object.values(hold.items).reduce((sum, quantity) => sum + quantity, 0);
  if (count < 1 || total < 2) throw new SaleError('bad-items');
  hold.items = { ...hold.items, [typeId]: count - 1 };
  if (count === 1) delete hold.items[typeId];
}

export const cleanPromo = (code: string) => code.trim().toUpperCase();

/** Codul se rezervă odată cu locurile, deci nu poate fi folosit de mai multe ori decât permite. */
export function applyPromo(sale: Sale, state: SaleState, orderId: string, code: string): void {
  const hold = state.holds[orderId];
  if (!hold || hold.locked) throw new SaleError('expired');
  delete hold.promo;
  const clean = cleanPromo(code);
  if (!clean) return;
  if (!Object.hasOwn(sale.promos, clean)) throw new SaleError('bad-promo');
  const reserved = Object.values(state.holds).filter((other) => other.promo === clean).length;
  if ((state.promoUsed[clean] ?? 0) + reserved >= sale.promos[clean]!.maxUses) {
    throw new SaleError('promo-used');
  }
  hold.promo = clean;
}

/** Transformă rezervarea în vânzare. Întoarce false dacă rezervarea nu mai există. */
export function settle(state: SaleState, orderId: string): boolean {
  const hold = state.holds[orderId];
  if (!hold) return false;
  for (const [id, quantity] of Object.entries(hold.items)) {
    state.sold[id] = (state.sold[id] ?? 0) + quantity;
  }
  if (hold.promo) state.promoUsed[hold.promo] = (state.promoUsed[hold.promo] ?? 0) + 1;
  delete state.holds[orderId];
  return true;
}

export interface Totals {
  subtotal: number;
  discount: number;
  fee: number;
  total: number;
}

export function totals(sale: Sale, items: Items, promoCode?: string): Totals {
  const subtotal = sale.types.reduce((sum, type) => sum + type.price * (items[type.id] ?? 0), 0);
  const promo = promoCode ? sale.promos[promoCode] : undefined;
  const wanted = (promo?.amount ?? 0) + Math.round((subtotal * (promo?.percent ?? 0)) / 100);
  const discount = Math.min(subtotal, wanted);
  const fee = subtotal > 0 ? SERVICE_FEE : 0;
  return { subtotal, discount, fee, total: subtotal - discount + fee };
}
