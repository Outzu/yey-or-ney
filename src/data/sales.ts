import type { Sale } from '@/domain/sales';

const YEY10 = { percent: 10, maxUses: 100 };

/**
 * Evenimentele pentru care vindem bilete. Doar cele inventate: la festivalurile reale
 * trimitem spre site-ul oficial, pentru că nu avem un contract cu organizatorii lor.
 */
export const SALES: Readonly<Record<string, Sale>> = {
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
