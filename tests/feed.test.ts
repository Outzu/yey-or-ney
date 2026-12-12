import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_POSTS } from '@/data/feed';
import { EARN, MAX_PHOTOS, momentOf, parseStars, parseText, REWARDS, WRITE_LIMIT } from '@/domain/feed';
import type { UserRecord } from '@/server/accounts/types';
import { MemoryFeedStore } from '@/server/feed/memory';
import { Feed } from '@/server/feed/service';
import { Sales } from '@/server/sales/service';
import { MemorySalesStore } from '@/server/sales/stores';

const user = (id: string, extra: Partial<UserRecord> = {}): UserRecord => ({
  id, handle: id, displayName: id.toUpperCase(), taste: {}, attended: [], isPublic: false,
  showArtists: true, showEvents: true, links: {}, createdAt: '2026-01-01', ...extra,
});

describe('validare', () => {
  it('acceptă stele întregi de la 1 la 5 sau deloc', () => {
    expect(parseStars(undefined)).toBeNull();
    expect(parseStars(4)).toBe(4);
    expect(parseStars(0)).toBeUndefined();
    expect(parseStars(6)).toBeUndefined();
    expect(parseStars(3.5)).toBeUndefined();
    expect(parseStars('5')).toBeUndefined();
  });
  it('taie spațiile și refuză textul gol sau prea lung', () => {
    expect(parseText('  salut  ', 10)).toBe('salut');
    expect(parseText('   ', 10)).toBeUndefined();
    expect(parseText('x'.repeat(11), 10)).toBeUndefined();
  });
});

it('spune dacă postarea e de dinainte, din timpul sau de după eveniment', () => {
  const event = { startDate: '2026-12-10', endDate: '2026-12-12' };
  expect(['2026-12-09', '2026-12-10', '2026-12-12', '2026-12-13'].map((day) => momentOf(day, event)))
    .toEqual(['before', 'live', 'live', 'after']);
});

describe('Feed', () => {
  let store: MemoryFeedStore;
  let feed: Feed;
  let tickets: Record<string, string[]>;
  const ana = user('ana');
  const bogdan = user('bogdan');
  // 12 decembrie 2026: „craciun-la-subsol” a trecut, „manele-la-subsol” urmează.
  const now = Date.parse('2026-12-12T12:00:00+02:00');

  beforeEach(() => {
    store = new MemoryFeedStore();
    tickets = { ana: ['manele-la-subsol', 'craciun-la-subsol'], bogdan: ['manele-la-subsol'] };
    feed = new Feed(
      store,
      async (ids) => [ana, bogdan].filter((u) => ids.includes(u.id)),
      async (id) => tickets[id] ?? [],
      () => now,
    );
  });

  it('arată postările demo grupate pe evenimente, cu media stelelor', async () => {
    const view = await feed.view(undefined);
    expect(view.events.flatMap((e) => e.posts)).toHaveLength(DEMO_POSTS.length);
    const craciun = view.events.find((e) => e.slug === 'craciun-la-subsol')!;
    expect(craciun.reviews).toBe(3);
    expect(craciun.average).toBe(4);
    expect(craciun.posts[0]!.author.demo).toBe(true);
    expect(view.postable).toEqual([]);
  });

  it('lasă pe oricine are cont să posteze și să comenteze, cu sau fără eveniment', async () => {
    expect(await feed.create(bogdan, 'nu-exista', 'Hai!', null)).toBe('no-event');
    const loose = (await feed.create(bogdan, null, 'Ce ascultați azi?', null)) as string;
    const other = (await feed.create(bogdan, 'neon-pe-bega', 'Hai!', null)) as string;
    const own = (await feed.create(bogdan, 'manele-la-subsol', 'Ne vedem acolo', null)) as string;
    expect(await feed.comment(ana, loose, 'Manele')).toBe(true);
    expect((await feed.notifications(bogdan))[0]).toMatchObject({ kind: 'comment', slug: null });

    const view = await feed.view(ana);
    const find = (id: string) => view.events.flatMap((e) => e.posts).find((p) => p.id === id)!;
    expect(find(loose)).toMatchObject({ slug: null, verified: false, moment: null });
    expect(find(loose).comments.map((c) => [c.author.name, c.text])).toEqual([['ANA', 'Manele']]);
    expect(find(other)).toMatchObject({ verified: false, moment: 'before' });
    expect(find(own)).toMatchObject({ verified: true });
    // Cele cu bilet sunt primele în listă.
    expect(view.postable.slice(0, 2).map((e) => e.slug).sort()).toEqual(['craciun-la-subsol', 'manele-la-subsol']);
    expect(view.postable.find((e) => e.slug === 'manele-la-subsol')!.reviewable).toBe(false);
  });

  it('recenzia cere un eveniment început; punctele, și bilet, o singură dată', async () => {
    expect(await feed.create(ana, null, 'Super', 5)).toBe('no-event');
    expect(await feed.create(ana, 'manele-la-subsol', 'Abia aștept', 5)).toBe('not-started');
    await feed.create(ana, 'craciun-la-subsol', 'A fost super', 5);
    await feed.create(ana, 'craciun-la-subsol', 'Încă o dată', 4);
    expect((await feed.rewards(ana)).points).toBe(EARN.review);

    expect(await feed.create(bogdan, 'craciun-la-subsol', 'Slab', 1)).toMatch(/^[\w-]+$/);
    expect((await feed.rewards(bogdan)).points).toBe(0);
  });

  it('numără o singură recenzie de om în medie', async () => {
    for (let i = 0; i < 5; i++) await feed.create(bogdan, 'craciun-la-subsol', 'Slab', 1);
    const [event] = (await feed.view(undefined, 'craciun-la-subsol')).events;
    expect(event!.reviews).toBe(4);
    expect(event!.average).toBe(3.3);
  });

  it('oprește șirurile lungi de postări', async () => {
    for (let i = 0; i < WRITE_LIMIT.count; i++) await feed.create(bogdan, null, 'spam', null);
    expect(await feed.create(bogdan, null, 'spam', null)).toBe('too-many');
    expect(await feed.comment(bogdan, 'demo-craciun-1', 'spam')).toBe('too-many');
    expect(await feed.create(ana, null, 'Eu pot', null)).not.toBe('too-many');
  });

  it('notifică autorul la aprecieri și comentarii, dar nu pe sine', async () => {
    const id = (await feed.create(bogdan, 'manele-la-subsol', 'Cine vine?', null)) as string;
    expect(await feed.like(ana, id)).toEqual({ liked: true, likes: 1 });
    expect(await feed.like(bogdan, id)).toEqual({ liked: true, likes: 2 });
    expect(await feed.like(ana, id)).toEqual({ liked: false, likes: 1 });
    await feed.comment(ana, id, 'Eu!');

    const notes = await feed.notifications(bogdan);
    // Ceasul e fix în test, deci ordinea dintre cele două nu contează.
    expect(notes.map((n) => `${n.kind}:${n.actor}`).sort()).toEqual(['comment:ANA', 'like:ANA']);
    expect(await feed.unread(bogdan)).toBe(2);
    await feed.markRead(bogdan);
    expect(await feed.unread(bogdan)).toBe(0);
  });

  it('poate aprecia postările demo, fără notificări pentru fanii inventați', async () => {
    expect(await feed.like(ana, 'demo-craciun-1')).toEqual({ liked: true, likes: 1 });
    expect(await feed.like(ana, 'nu-exista')).toBeUndefined();
  });

  it('doar autorul șterge postarea sau îi pune poză', async () => {
    const id = (await feed.create(bogdan, 'manele-la-subsol', 'Poza vine', null)) as string;
    expect(await feed.addPhoto(ana, id, Buffer.from('x'))).toBe(false);
    for (let i = 0; i < MAX_PHOTOS; i++) expect(await feed.addPhoto(bogdan, id, Buffer.from(`jpeg${i}`))).toBe(true);
    expect(await feed.addPhoto(bogdan, id, Buffer.from('în plus'))).toBe(false);
    const shown = (await feed.view(undefined, 'manele-la-subsol')).events[0]!.posts.find((p) => p.id === id)!;
    const versions = shown.photos.map((url) => url.split('v=')[1]!);
    expect((await feed.photo(id, versions[1]!))?.toString()).toBe('jpeg1');
    expect(await feed.delete(ana, id)).toBe(false);
    expect(await feed.delete(bogdan, id)).toBe(true);
    expect(await feed.photo(id, versions[0]!)).toBeUndefined();
  });

  it('acordă puncte pentru profil și le transformă într-un cod de reducere', async () => {
    const full = user('ana', { photo: 'v1', taste: { ian: 1 }, city: 'Cluj-Napoca', isPublic: true });
    const profile = EARN.photo + EARN.taste + EARN.city + EARN.public;
    let rewards = await feed.rewards(full);
    expect(rewards.points).toBe(profile);
    expect(rewards.steps.every((step) => step.done)).toBe(true);
    expect((await feed.rewards(full)).points).toBe(profile);

    await feed.create(full, 'craciun-la-subsol', 'Super', 5);
    const [cheap] = REWARDS;
    const code = await feed.redeem(full, cheap.cost);
    expect(code).toMatch(/^PCT-[A-Z0-9]{8}$/);
    rewards = await feed.rewards(full);
    expect(rewards.points).toBe(profile + EARN.review - cheap.cost);
    expect(rewards.codes).toEqual([expect.objectContaining({ code, percent: cheap.percent, used: false })]);
    expect(await feed.redeem(full, 9999)).toBeUndefined();

    expect(await feed.rewardPromo(code!, 'altcineva')).toBeUndefined();
    expect(await feed.rewardPromo(code!, 'ana')).toEqual({ percent: cheap.percent, maxUses: 1 });
    await feed.useReward(code!, 'comanda-1');
    expect(await feed.rewardPromo(code!, 'ana')).toBeUndefined();
  });

  it('nu dă coduri fără destule puncte', async () => {
    expect(await feed.redeem(ana, REWARDS[0].cost)).toBeUndefined();
  });

  it('la ștergerea contului dispar postările, aprecierile și punctele', async () => {
    const id = (await feed.create(ana, 'manele-la-subsol', 'Pa', null)) as string;
    await feed.like(ana, 'demo-craciun-1');
    await feed.removeUser('ana');
    expect(await store.post(id)).toBeUndefined();
    expect((await store.post('demo-craciun-1'))!.likes).toEqual([]);
    expect((await feed.rewards(ana)).points).toBe(0);
  });
});

describe('coduri din puncte la vânzare', () => {
  it('se aplică doar cumpărătorului lor și se consumă la plată', async () => {
    const sales = new Sales(new MemorySalesStore(), undefined, () => 1_000_000);
    const used: string[] = [];
    sales.rewards = {
      find: async (code, userId) => (code === 'PCT-TEST2345' && userId === 'ana' && !used.length ? { percent: 25, maxUses: 1 } : undefined),
      redeem: async (code, orderId) => void used.push(`${code}:${orderId}`),
    };
    const contact = { name: 'Ana', email: 'ana@example.com', phone: '' };

    const id = await sales.reserve('manele-la-subsol', 'ana', { general: 2 });
    await sales.promo(id, 'ana', 'pct-test2345');
    const order = (await sales.order(id, 'ana'))!;
    expect(order.promo).toBe('PCT-TEST2345');
    expect(order.discount).toBe(Math.round(order.subtotal * 0.25));

    await sales.remove(id, 'ana', 'general');
    const fewer = (await sales.order(id, 'ana'))!;
    expect(fewer.subtotal).toBe(order.subtotal / 2);
    expect(fewer.discount).toBe(Math.round(fewer.subtotal * 0.25));

    await sales.pay(id, 'ana', { contact, news: false, method: 'demo' }, 'Bilete', 'ro');
    await sales.payDemo(id, 'ana', true);
    expect(used).toEqual([`PCT-TEST2345:${id}`]);

    const other = await sales.reserve('manele-la-subsol', 'bogdan', { general: 1 });
    await expect(sales.promo(other, 'bogdan', 'PCT-TEST2345')).rejects.toMatchObject({ code: 'bad-promo' });
  });
});
