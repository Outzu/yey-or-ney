import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SalesReport } from '@/domain/api';
import { parseDraft, type DraftContent } from '@/domain/organizer';
import { placeOf, slugOf, ticketsOf, toPublished } from '@/domain/publish';
import { reserve, type Sale, type SaleState } from '@/domain/sales';
import { MemoryAuth, MemoryUserStore } from '@/server/accounts/memory';
import { Accounts } from '@/server/accounts/service';
import { findEvent, listAllEvents } from '@/server/catalog';
import { DEMO_ORGANIZER } from '@/domain/organizer';
import { MAX_DEMO_PUBLISHED, Organizers, type Desk } from '@/server/organizer/service';
import { MemoryOrganizerStore } from '@/server/organizer/stores';
import { onSale, publishedRecords, removePublished, saleFor } from '@/server/published';

const draft = (extra: Partial<DraftContent> = {}): DraftContent => ({
  title: 'Seară de probă la Cluj', description: 'Două trupe.', city: 'Cluj-Napoca', venue: 'Sala mică', startDate: '2027-06-05', capacity: 500,
  price: 100, budget: [], sponsors: [], tips: [],
  sets: [
    { id: 'a', artistId: 'coma', stage: 'Mare', start: '2027-06-05T20:00', end: '2027-06-05T21:00' },
    { id: 'b', artistId: 'ian', stage: 'Mare', start: '2027-06-05T23:30', end: '2027-06-06T00:30' },
  ],
  ...extra,
});
const tickets = [
  { id: 'pass', name: 'Abonament', kind: 'pass' as const, price: 250, capacity: 300 },
  { id: 'day', name: 'Bilet de o zi', kind: 'day' as const, price: 120, capacity: 150 },
];

describe('constructorul de bilete', () => {
  const read = (extra: object) => parseDraft({ ...draft(), ...extra }, () => true);
  it('păstrează tipurile bune și refuză prețuri, limite sau feluri nepermise', () => {
    expect((read({ tickets }) as DraftContent).tickets).toEqual(tickets);
    expect((read({ tickets: [] }) as DraftContent).tickets).toBeUndefined();
    for (const bad of [
      [{ ...tickets[0], price: -1 }], [{ ...tickets[0], price: 10.5 }], [{ ...tickets[0], capacity: 0 }], [{ ...tickets[0], kind: 'vip' }],
      [{ ...tickets[0], name: ' ' }], [tickets[0], tickets[0]], Array.from({ length: 7 }, (_, i) => ({ ...tickets[0], id: `t${i}` })),
    ]) expect(read({ tickets: bad }), JSON.stringify(bad).slice(0, 70)).toBe('invalid');
  });
  it('fără tipuri construite vinde un singur tip, la prețul și capacitatea planului', () => {
    expect(ticketsOf(draft())).toEqual([{ id: 'general', name: 'Acces general', kind: 'pass', price: 100, capacity: 500 }]);
    expect(ticketsOf(draft({ capacity: 0 }))).toEqual([]);
    expect(ticketsOf(draft({ tickets }))).toBe(tickets);
  });
});

describe('publicarea unei ciorne', () => {
  it('trece prețurile în bani, cu limita fiecărui tip, și pune cel mai mic preț pe eveniment', () => {
    const made = toPublished(draft({ tickets }), 'seara', '2026-12-12');
    if (typeof made === 'string') throw new Error(made);
    expect(made.sale.types).toEqual([
      { id: 'pass', name: { ro: 'Abonament', en: 'Abonament' }, price: 25000, capacity: 300 },
      { id: 'day', name: { ro: 'Bilet de o zi', en: 'Bilet de o zi' }, price: 12000, capacity: 150 },
    ]);
    expect(made.sale.promos).toEqual({});
    expect(made.event.price).toEqual({ amount: 120, currency: 'RON' });
    expect(made.event).toMatchObject({ slug: 'seara', fictional: false, published: true, startDate: '2027-06-05', endDate: '2027-06-05', lat: 46.7712 });
    expect(made.event.sets.map((set) => set.start)).toEqual(['2027-06-05T20:00:00+03:00', '2027-06-05T23:30:00+03:00']);
    expect(made.event.lineup).toEqual([{ artistId: 'coma' }, { artistId: 'ian' }]);
  });
  it('refuză planul fără artiști, fără bilete, fără loc cunoscut sau cu data trecută', () => {
    expect(toPublished(draft({ sets: [] }), 's', '2026-12-12')).toBe('no-artists');
    expect(toPublished(draft({ capacity: 0 }), 's', '2026-12-12')).toBe('no-tickets');
    expect(toPublished(draft({ city: 'Undeva' }), 's', '2026-12-12')).toBe('no-place');
    expect(toPublished(draft(), 's', '2027-06-05')).toBe('past');
  });
  it('ia locul din incinta desenată și face adrese fără diacritice', () => {
    const site = { perimeter: [{ lat: 44, lng: 26 }, { lat: 46, lng: 28 }], zones: [] };
    expect(placeOf({ city: 'Undeva', site })).toEqual([45, 27]);
    expect(placeOf({ city: 'iași' })).toBeDefined();
    expect(slugOf('Noapte de Trap: Iași & Țară!', 'abc123')).toBe('noapte-de-trap-iasi-tara-abc123');
  });
});

describe('Organizers: publicare', () => {
  let store: MemoryOrganizerStore;
  let tools: Organizers;
  let reports: SalesReport[];
  const now = Date.parse('2026-12-12T12:00:00+02:00');
  const join = async (email: string): Promise<Desk> => {
    await tools.signUp('Club', email, 'parola-lunga-1', email);
    return tools.at((await store.byEmail(email))!, undefined, email);
  };
  const demo = async (visitor: string): Promise<Desk> => {
    await tools.signIn(DEMO_ORGANIZER.email, DEMO_ORGANIZER.password, 'ip');
    return tools.at((await store.byEmail(DEMO_ORGANIZER.email))!, visitor, 'ip');
  };
  const save = async (desk: Desk, content = draft({ tickets })) => ((await tools.createDraft(desk, content)) as { id: string }).id;

  beforeEach(async () => {
    for (const record of publishedRecords()) await removePublished(record.slug);
    store = new MemoryOrganizerStore();
    reports = [];
    tools = new Organizers(new Accounts(new MemoryAuth(), new MemoryUserStore()), store, vi.fn(async () => ({ error: 'unavailable' as const })), {
      feed: async () => ({ event: null, events: [], postable: [], signedIn: false }),
      reports: async () => reports,
    }, () => now);
  });

  it('ciorna publicată apare în catalog, cu bilete, o singură dată și doar la organizatorul ei', async () => {
    const [ana, bogdan] = [await join('ana@exemplu.ro'), await join('bogdan@exemplu.ro')];
    const id = await save(ana);
    expect(await tools.publish(bogdan, id)).toBe('missing');
    const { slug } = (await tools.publish(ana, id)) as { slug: string };
    expect((await findEvent(slug))?.title).toBe('Seară de probă la Cluj');
    expect((await listAllEvents()).filter((event) => event.slug === slug)).toHaveLength(1);
    expect(onSale(slug)).toBe(true);
    expect(saleFor(slug)!.types.map((type) => [type.price, type.capacity])).toEqual([[25000, 300], [12000, 150]]);
    expect(await tools.publish(ana, id)).toBe('already');
    const user = { displayName: 'Club' } as never;
    expect((await tools.panel(ana, user)).events.map((event) => [event.slug, event.published, event.real])).toEqual([[slug, true, false]]);
    expect((await tools.panel(ana, user)).drafts[0]!.published).toBe(slug);
    expect((await tools.panel(bogdan, user)).events).toEqual([]);
  });

  it('se retrage doar de proprietar și doar cât timp nu s-a vândut sau rezervat nimic', async () => {
    const [ana, bogdan] = [await join('ana@exemplu.ro'), await join('bogdan@exemplu.ro')];
    const { slug } = (await tools.publish(ana, await save(ana))) as { slug: string };
    expect(await tools.unpublish(bogdan, slug)).toBe('missing');
    expect(await tools.unpublish(ana, 'craciun-la-subsol')).toBe('missing');
    reports = [{ types: [{ sold: 0, held: 1 }], orders: 0 } as never];
    expect(await tools.unpublish(ana, slug)).toBe('sold');
    reports = [{ types: [{ sold: 0, held: 0 }], orders: 0 } as never];
    expect(await tools.unpublish(ana, slug)).toBe('ok');
    expect(await findEvent(slug)).toBeUndefined();
    expect(onSale(slug)).toBe(false);
  });

  it('nu publică un plan incomplet și ține contul demo sub limită, pe vizitator', async () => {
    const ana = await join('ana@exemplu.ro');
    expect(await tools.publish(ana, await save(ana, draft({ sets: [] })))).toBe('no-artists');
    expect(await tools.publish(ana, await save(ana, draft({ startDate: '2026-12-12', sets: [] })))).toBe('no-artists');
    const [one, other] = [await demo('a'.repeat(32)), await demo('b'.repeat(32))];
    for (let i = 0; i < MAX_DEMO_PUBLISHED; i++) expect(await tools.publish(one, await save(one))).toHaveProperty('slug');
    expect(await tools.publish(one, await save(one))).toBe('limit');
    expect(await tools.publish(other, await save(other))).toHaveProperty('slug');
    const user = { displayName: 'Demo' } as never;
    const mine = (await tools.panel(one, user)).events.filter((event) => event.published);
    expect(mine).toHaveLength(MAX_DEMO_PUBLISHED);
  });
});

describe('câmpurile de prezentare și regulile vânzării', () => {
  const extra = { kind: 'standup', organizer: 'Firma Mea', partner: 'Un Brand', rules: 'Minim 16 ani.', endDate: '2027-06-07', maxPerBuyer: 2, saleStart: '2027-05-01T10:00' };

  it('ajung din ciornă în eveniment și în vânzare', () => {
    const read = parseDraft({ ...draft(), ...extra, tickets: [{ id: 'a', name: 'VIP', kind: 'pass', price: 300, capacity: 10, details: 'include camping' }] }, () => true);
    if (typeof read === 'string') throw new Error(read);
    const made = toPublished(read, 'x', '2027-01-01');
    if (typeof made === 'string') throw new Error(made);
    expect(made.event).toMatchObject({ kind: 'standup', organizer: 'Firma Mea', partner: 'Un Brand', rules: 'Minim 16 ani.', endDate: '2027-06-07' });
    expect(made.sale).toMatchObject({ maxTickets: 2, rules: 'Minim 16 ani.', opensAt: Date.parse('2027-05-01T10:00:00+03:00') });
    expect(made.sale.types[0]).toMatchObject({ details: 'include camping', price: 30000 });
  });

  it('refuză valori greșite', () => {
    expect(parseDraft({ ...draft(), kind: 'circ' }, () => true)).toBe('invalid');
    expect(parseDraft({ ...draft(), maxPerBuyer: 50 }, () => true)).toBe('invalid');
    expect(parseDraft({ ...draft(), endDate: '2027-01-01' }, () => true)).toBe('invalid');
    expect(parseDraft({ ...draft(), saleStart: 'mâine' }, () => true)).toBe('invalid');
  });

  it('nu rezervă înainte de începutul vânzării și nici peste limita organizatorului', () => {
    const sale: Sale = { currency: 'RON', types: [{ id: 'a', name: { ro: 'A', en: 'A' }, price: 1000, capacity: 10 }], promos: {}, maxTickets: 2, opensAt: 1000 };
    const state = (): SaleState => ({ sold: {}, holds: {}, waiting: [], active: {}, promoUsed: {} });
    expect(() => reserve(sale, state(), 'o1', 'u', { a: 1 }, 999)).toThrow('not-open');
    expect(() => reserve(sale, state(), 'o1', 'u', { a: 3 }, 1000)).toThrow('bad-items');
    expect(reserve(sale, state(), 'o1', 'u', { a: 2 }, 1000).items).toEqual({ a: 2 });
  });
});

describe('intrare liberă și participanți adăugați de mână', () => {
  it('intrarea liberă se publică fără vânzare: nimic de cumpărat sau de rezervat', () => {
    const read = parseDraft({ ...draft(), free: true, tickets, capacity: 0 }, () => true) as DraftContent;
    expect(ticketsOf(read)).toEqual([]);
    const made = toPublished(read, 'x', '2027-01-01');
    if (typeof made === 'string') throw new Error(made);
    expect(made.sale).toBeUndefined();
    expect(made.event.price).toEqual({ amount: 0, currency: 'RON' });
    expect(toPublished({ ...read, free: undefined, tickets: undefined }, 'x', '2027-01-01')).toBe('no-tickets');
  });

  it('participanții de mână trec de validare doar dacă sunt declarați și primesc id unic la publicare', () => {
    const set = { id: 'c', artistId: 'x-abcd12', stage: 'Mare', start: '2027-06-05T18:00', end: '2027-06-05T19:00' };
    const none = (id: string) => id === 'coma' || id === 'ian';
    expect(parseDraft({ ...draft(), sets: [set] }, none)).toBe('invalid');
    expect(parseDraft({ ...draft(), sets: [set], performers: [{ id: 'coma', name: 'Fals' }] }, none)).toBe('invalid');
    const read = parseDraft({ ...draft(), sets: [set], performers: [{ id: 'x-abcd12', name: 'Teo' }, { id: 'x-nefolosit', name: 'Altul' }] }, none) as DraftContent;
    expect(read.performers).toEqual([{ id: 'x-abcd12', name: 'Teo' }]);
    const made = toPublished(read, 'seara-abc', '2027-01-01');
    if (typeof made === 'string') throw new Error(made);
    expect(made.artists).toEqual([{ id: 'u-seara-abc-1', name: 'Teo', genres: [], similar: [] }]);
    expect(made.event.lineup).toEqual([{ artistId: 'u-seara-abc-1' }]);
    expect(made.event.sets[0]!.artistId).toBe('u-seara-abc-1');
  });
});
