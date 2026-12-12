import { EUR_IN_LEI } from '@/domain/matching';
import type { Sale } from '@/domain/sales';
import { EVENTS } from './events';
import { PROTO_EVENTS } from './proto-events';

const YEY10 = { percent: 10, maxUses: 100 };

/**
 * Evenimentele din prototip și festivalurile reale cu preț anunțat au un singur tip de bilet, la prețul afișat.
 * Comenzile sunt în lei, deci prețurile în euro se trec la cursul folosit și la bugete. Unele sunt reale, dar
 * nu avem contract cu organizatorii lor: biletele sunt demo, ale organizatorului demo, și se plătesc doar
 * de probă (env.ts refuză o cheie Stripe reală).
 */
const IMPORTED: Record<string, Sale> = Object.fromEntries(
  [...PROTO_EVENTS, ...EVENTS.filter((event) => !event.fictional)].flatMap(({ slug, price }) => price ? [[slug, {
    currency: 'RON',
    types: [{ id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: Math.round(price.amount * (price.currency === 'EUR' ? EUR_IN_LEI : 1)) * 100, capacity: 500 }],
    promos: {},
  }]] : []),
);

/** Evenimentele cu bilete. Dacă evenimentul s-a încheiat, serviciul de vânzări nu mai primește comenzi. */
export const SALES: Readonly<Record<string, Sale>> = {
  ...IMPORTED,
  'craciun-la-subsol': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 5000, capacity: 220 },
    ],
    promos: { YEY10 },
  },
  'toamna-la-hala-2026': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 9000, capacity: 900 },
      { id: 'vip', name: { ro: 'VIP', en: 'VIP' }, price: 19000, capacity: 60 },
    ],
    promos: { YEY10 },
  },
  'sapte-coline-fest-2027': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 22000, capacity: 4000 },
      { id: 'vip', name: { ro: 'VIP', en: 'VIP' }, price: 48000, capacity: 250 },
    ],
    promos: { YEY10 },
  },
  'ponton-fest-2027': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 15000, capacity: 1800 },
      { id: 'vip', name: { ro: 'VIP', en: 'VIP' }, price: 32000, capacity: 120 },
    ],
    promos: { YEY10 },
  },
  'curtea-fabricii-2027': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 11000, capacity: 700 },
    ],
    promos: { YEY10 },
  },
  'manele-la-subsol': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 6000, capacity: 200 },
      { id: 'ring', name: { ro: 'Loc lângă ring', en: 'Ringside' }, price: 15000, capacity: 20 },
    ],
    promos: { YEY10 },
  },
  'noapte-la-hala-zero': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 8000, capacity: 300 },
      { id: 'backstage', name: { ro: 'Acces în spatele scenei', en: 'Backstage' }, price: 16000, capacity: 12 },
    ],
    promos: { YEY10 },
  },
  // Sală mică, ca să se vadă repede ce se întâmplă când se termină biletele.
  'cartier-live': {
    currency: 'RON',
    types: [
      { id: 'general', name: { ro: 'Acces general', en: 'General admission' }, price: 5000, capacity: 8 },
    ],
    promos: { YEY10 },
  },
  'neon-pe-bega': {
    currency: 'RON',
    types: [
      { id: 'pass', name: { ro: 'Abonament 2 zile', en: 'Two-day pass' }, price: 18000, capacity: 5000 },
      { id: 'vip', name: { ro: 'Abonament VIP', en: 'VIP pass' }, price: 42000, capacity: 200 },
    ],
    promos: { YEY10, NEON20: { amount: 2000, maxUses: 50 } },
    waitingRoom: { maxActive: 500, demoAhead: 8 },
  },
};

export const isOnSale = (slug: string) => Object.hasOwn(SALES, slug);
