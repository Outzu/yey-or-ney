import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_POSTS } from '@/data/feed';
import {
  DAILY, DAILY_CAP, EARN, GROUP_STEPS, MAX_PHOTOS, MIN_PAID_TEXT, momentOf, ONCE, parseStars, parseText, PROFILE_STEPS,
  QUIZ_STEPS, REWARDS, WRITE_LIMIT,
} from '@/domain/feed';
import type { UserRecord } from '@/server/accounts/types';
import { MemoryFeedStore } from '@/server/feed/memory';
import { grant } from '@/server/feed/points';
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
  const start = Date.parse('2026-12-12T12:00:00+02:00');
  const DAY = 24 * 60 * 60 * 1000;
  let now = start;
  /** O postare destul de lungă ca să conteze la puncte. */
  const LONG = 'Ne vedem diseară în fața scenei mari?';
  const post = async (author: UserRecord, text = LONG, slug: string | null = null) => {
    const result = await feed.create(author, slug, text, null);
    if (typeof result === 'string') throw new Error(result);
    return result.id;
  };
  const points = async (who: UserRecord) => (await feed.rewards(who)).points;

  beforeEach(() => {
    store = new MemoryFeedStore();
    now = start;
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
    const loose = await post(bogdan, 'Ce ascultați azi?');
    const other = await post(bogdan, 'Hai!', 'neon-pe-bega');
    const own = await post(bogdan, 'Ne vedem acolo', 'manele-la-subsol');
    expect(await feed.comment(ana, loose, 'Manele')).toEqual({ earned: 0 });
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

  it('postările scrise într-un grup apar doar pe pagina grupului', async () => {
    const all = async (groupId?: string) => (await feed.view(ana, undefined, groupId)).events.flatMap((e) => e.posts.map((p) => p.text));
    await feed.create(ana, null, 'Doar pentru gașcă', null, 'grup-1');
    await feed.create(ana, null, 'Pentru toată lumea', null);
    expect(await all('grup-1')).toEqual(['Doar pentru gașcă']);
    expect(await all('alt-grup')).toEqual([]);
    expect(await all()).toContain('Pentru toată lumea');
    expect(await all()).not.toContain('Doar pentru gașcă');
  });

  it('recenzia cere un eveniment început; punctele, și bilet, o singură dată', async () => {
    expect(await feed.create(ana, null, 'Super', 5)).toBe('no-event');
    expect(await feed.create(ana, 'manele-la-subsol', 'Abia aștept', 5)).toBe('not-started');
    await feed.create(ana, 'craciun-la-subsol', 'A fost super', 5);
    await feed.create(ana, 'craciun-la-subsol', 'Încă o dată', 4);
    expect((await feed.rewards(ana)).points).toBe(EARN.review);

    expect(await feed.create(bogdan, 'craciun-la-subsol', 'Slab', 1)).toEqual({ id: expect.stringMatching(/^[\w-]+$/), earned: 0 });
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
    const id = await post(bogdan, 'Cine vine?', 'manele-la-subsol');
    expect(await feed.like(ana, id)).toMatchObject({ liked: true, likes: 1 });
    expect(await feed.like(bogdan, id)).toMatchObject({ liked: true, likes: 2 });
    expect(await feed.like(ana, id)).toMatchObject({ liked: false, likes: 1 });
    await feed.comment(ana, id, 'Eu!');

    const notes = await feed.notifications(bogdan);
    // Ceasul e fix în test, deci ordinea dintre cele două nu contează.
    expect(notes.map((n) => `${n.kind}:${n.actor}`).sort()).toEqual(['comment:ANA', 'like:ANA']);
    expect(await feed.unread(bogdan)).toBe(2);
    await feed.markRead(bogdan);
    expect(await feed.unread(bogdan)).toBe(0);
  });

  it('poate aprecia postările demo, fără notificări pentru fanii inventați', async () => {
    expect(await feed.like(ana, 'demo-craciun-1')).toEqual({ liked: true, likes: 1, earned: 0 });
    expect(await feed.like(ana, 'nu-exista')).toBeUndefined();
  });

  it('doar autorul șterge postarea sau îi pune poză', async () => {
    const id = await post(bogdan, 'Poza vine', 'manele-la-subsol');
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
    const full = user('ana', { photo: 'v1', taste: { ian: 1, azteca: 0.45, deliric: 0.45 }, city: 'Cluj-Napoca', isPublic: true });
    // Un favorit (pondere 1) înseamnă și pasul „favoriți” din chestionar.
    const profile = EARN.photo + EARN.taste + EARN.city + EARN.public + EARN.favourites;
    let rewards = await feed.rewards(full);
    expect(rewards.points).toBe(profile);
    expect(rewards.steps.filter((step) => step.done).map((step) => step.kind).sort())
      .toEqual(['city', 'favourites', 'photo', 'public', 'taste']);
    expect((await feed.rewards(full)).points).toBe(profile);

    await feed.create(full, 'craciun-la-subsol', 'Super', 5);
    const [cheap] = REWARDS;
    // Profilul și o recenzie nu ajung pentru un cod.
    expect(await feed.redeem(full, cheap.cost)).toBeUndefined();
    await store.award('ana', 'test:rest', cheap.cost);
    const code = await feed.redeem(full, cheap.cost);
    expect(code).toMatch(/^PCT-[A-Z0-9]{8}$/);
    rewards = await feed.rewards(full);
    expect(rewards.points).toBe(profile + EARN.review);
    expect(rewards.codes).toEqual([expect.objectContaining({ code, percent: cheap.percent, used: false })]);
    expect(await feed.redeem(full, 9999)).toBeUndefined();

    expect(await feed.rewardPromo(code!, 'altcineva')).toBeUndefined();
    expect(await feed.rewardPromo(code!, 'ana')).toEqual({ percent: cheap.percent, maxUses: 1 });
    await feed.useReward(code!, 'comanda-1');
    expect(await feed.rewardPromo(code!, 'ana')).toBeUndefined();
  });

  describe('puncte', () => {
    it('aprecierea aduce un punct o singură dată pe postare, oricât ai apăsa', async () => {
      const id = await post(bogdan);
      expect(await feed.like(ana, id)).toEqual({ liked: true, likes: 1, earned: EARN.like });
      expect(await feed.like(ana, id)).toEqual({ liked: false, likes: 0, earned: 0 });
      expect(await feed.like(ana, id)).toEqual({ liked: true, likes: 1, earned: 0 });
      // Nici a doua zi: cheia e a postării, nu a zilei.
      now += DAY;
      await feed.like(ana, id);
      expect((await feed.like(ana, id))!.earned).toBe(0);
      expect(await points(ana)).toBe(EARN.like);
    });

    it('nu plătește aprecierile și comentariile la postările tale sau la cele demo', async () => {
      const mine = await post(ana);
      expect((await feed.like(ana, mine))!.earned).toBe(0);
      expect(await feed.comment(ana, mine, 'Îmi răspund singură aici')).toEqual({ earned: 0 });
      expect((await feed.like(ana, 'demo-craciun-1'))!.earned).toBe(0);
      expect(await feed.comment(ana, 'demo-craciun-1', 'Ce seară a fost aceea')).toEqual({ earned: 0 });
      // Doar postarea ei a contat.
      expect(await points(ana)).toBe(EARN.post);
    });

    it('comentariul aduce puncte o dată pe postare și doar dacă spune ceva', async () => {
      const id = await post(bogdan);
      expect(await feed.comment(ana, id, 'x'.repeat(MIN_PAID_TEXT.comment - 1))).toEqual({ earned: 0 });
      expect(await feed.comment(ana, id, 'Vin și eu cu gașca')).toEqual({ earned: EARN.comment });
      expect(await feed.comment(ana, id, 'Și încă un comentariu lung')).toEqual({ earned: 0 });
      expect(await points(ana)).toBe(EARN.comment);
    });

    it('postările scurte nu aduc nimic, iar ștergerea și repostarea nu trec de plafonul zilei', async () => {
      expect(await feed.create(ana, null, 'x'.repeat(MIN_PAID_TEXT.post - 1), null)).toMatchObject({ earned: 0 });
      const paid = DAILY.post / EARN.post;
      for (let i = 0; i < paid + 3; i++) {
        const id = await post(ana);
        await feed.delete(ana, id);
      }
      expect(await points(ana)).toBe(DAILY.post);
      // Punctele rămân după ștergere, dar nu se mai pot lua din nou azi.
      expect(await feed.create(ana, null, LONG, null)).toMatchObject({ earned: 0 });
      now += DAY;
      expect(await feed.create(ana, null, LONG, null)).toMatchObject({ earned: EARN.post });
    });

    it('ține plafonul pe fiecare fel de acțiune și pe toată ziua, apoi o ia de la capăt a doua zi', async () => {
      const ids: string[] = [];
      for (let i = 0; i < 8; i++) ids.push(await post(bogdan));

      let likes = 0;
      for (const id of ids) likes += (await feed.like(ana, id))!.earned;
      expect(likes).toBe(DAILY.like);

      let comments = 0;
      for (const id of ids) {
        const result = await feed.comment(ana, id, 'Un comentariu cât se poate de serios');
        comments += typeof result === 'string' ? 0 : result.earned;
      }
      expect(comments).toBe(DAILY.comment);

      // Mai e loc doar de 4 puncte până la plafonul comun: o postare întreagă și o parte din a doua.
      const left = DAILY_CAP - DAILY.like - DAILY.comment;
      expect(left).toBe(4);
      const posts = [];
      for (let i = 0; i < 3; i++) posts.push(((await feed.create(ana, null, LONG, null)) as { earned: number }).earned);
      expect(posts).toEqual([EARN.post, left - EARN.post, 0]);

      const rewards = await feed.rewards(ana);
      expect(rewards.points).toBe(DAILY_CAP);
      expect(rewards.today).toBe(DAILY_CAP);
      expect(rewards.daily).toEqual([
        { kind: 'like', points: EARN.like, cap: DAILY.like, today: DAILY.like },
        { kind: 'comment', points: EARN.comment, cap: DAILY.comment, today: DAILY.comment },
        { kind: 'post', points: EARN.post, cap: DAILY.post, today: left },
      ]);
      expect(rewards.earned).toEqual([
        { kind: 'post', points: left }, { kind: 'comment', points: DAILY.comment }, { kind: 'like', points: DAILY.like },
      ]);

      now += DAY;
      expect((await feed.rewards(ana)).today).toBe(0);
      expect(await feed.create(ana, null, LONG, null)).toMatchObject({ earned: EARN.post });
      expect(await points(ana)).toBe(DAILY_CAP + EARN.post);
    });

    it('recenzia cu bilet e în afara plafonului, dar o singură dată pe eveniment', async () => {
      for (let i = 0; i < DAILY.post / EARN.post; i++) await post(ana);
      expect(await feed.create(ana, 'craciun-la-subsol', 'A fost o seară foarte bună', 5)).toMatchObject({ earned: EARN.review });
      // A doua recenzie la același eveniment e o postare obișnuită, iar plafonul postărilor e atins.
      expect(await feed.create(ana, 'craciun-la-subsol', 'Și încă o părere despre seară', 4)).toMatchObject({ earned: 0 });
      expect(await points(ana)).toBe(DAILY.post + EARN.review);
      now += DAY;
      expect(await feed.create(ana, 'craciun-la-subsol', 'Mă tot gândesc la seara aceea', 5)).toMatchObject({ earned: EARN.post });
      // Fără bilet, recenzia e tot o postare obișnuită.
      expect(await feed.create(bogdan, 'craciun-la-subsol', 'Am auzit că a fost bine acolo', 4)).toMatchObject({ earned: EARN.post });
    });

    it('trimite notificare doar pentru sumele mari, nu pentru fiecare punct', async () => {
      const id = await post(bogdan);
      await feed.like(ana, id);
      await feed.comment(ana, id, 'Un comentariu care aduce puncte');
      await post(ana);
      await feed.once('ana', 'group');
      expect(await points(ana)).toBe(EARN.like + EARN.comment + EARN.post + EARN.group);
      expect(await feed.notifications(ana)).toEqual([]);
      await feed.create(ana, 'craciun-la-subsol', 'Super', 5);
      expect(await feed.notifications(ana)).toMatchObject([{ kind: 'points', points: EARN.review, reason: 'review' }]);
    });

    it('plătește o singură dată primul grup și prima intrare într-un grup public', async () => {
      expect(await feed.once('ana', 'group')).toBe(EARN.group);
      expect(await feed.once('ana', 'group')).toBe(0);
      expect(await feed.once('ana', 'join')).toBe(EARN.join);
      expect(await feed.once('ana', 'join')).toBe(0);
      expect(await points(ana)).toBe(EARN.group + EARN.join);
      expect((await feed.rewards(ana)).earned).toEqual([{ kind: 'groups', points: EARN.group + EARN.join }]);
    });

    it('plătește fiecare pas din chestionar o dată, chiar dacă răspunsurile se schimbă', async () => {
      const answered = (extra: Partial<UserRecord>) => user('ana', extra);
      expect(await feed.syncProfile(answered({ prefs: { team: 'fcsb' } }), true)).toBe(EARN.team);
      expect(await feed.syncProfile(answered({ prefs: { team: 'none' } }), true)).toBe(0);
      // „Nu” se plătește la fel ca „da”, iar schimbarea răspunsului nu mai aduce nimic.
      expect(await feed.syncProfile(answered({ prefs: { refused: ['manele'] } }), true)).toBe(EARN['ask-manele']);
      expect(await feed.syncProfile(answered({ prefs: { genres: ['manele', 'metal'] } }), true)).toBe(EARN['ask-rock']);
      // Sub trei artiști nu se plătește.
      expect(await feed.syncProfile(answered({ taste: { a: 0.45, b: 0.45 } }), true)).toBe(0);
      expect(await feed.syncProfile(answered({ taste: { a: 0.45, b: 0.45, c: 0.45 } }), true)).toBe(EARN.taste);
      expect(await feed.syncProfile(answered({ taste: { a: 1, b: 0.45, c: 0.45 } }), true)).toBe(EARN.favourites);
      expect(await feed.syncProfile(answered({ prefs: { nights: ['club'] } }), true)).toBe(EARN.nights);
      // Drumul și bugetul se plătesc împreună; unul singur nu ajunge.
      expect(await feed.syncProfile(answered({ prefs: { travel: 'near' } }), true)).toBe(0);
      expect(await feed.syncProfile(answered({ prefs: { travel: 'far', budget: 0 }, city: 'Iași' }), true)).toBe(EARN.plans + EARN.city);
      const all = answered({
        taste: { a: 1, b: 0.45, c: 0.45 }, city: 'Sibiu',
        prefs: {
          team: 'none', genres: ['techno', 'rock', 'pop', 'trap'], refused: ['manele', 'jazz', 'soul', 'folk', 'standup', 'theatre'],
          nights: ['festival'], travel: 'local', budget: 100,
        },
      });
      // Au rămas șase întrebări: hip-hop, electronică, pop, jazz, stand-up și teatru.
      expect(await feed.syncProfile(all, true)).toBe(6);
      expect(await feed.syncProfile(all, true)).toBe(0);
      // „quiet” e pentru chestionar, care arată punctele pe loc.
      expect(await feed.notifications(ana)).toEqual([]);
      const quiz = (await feed.rewards(all)).steps.filter((step) => (QUIZ_STEPS as readonly string[]).includes(step.kind));
      expect(quiz.every((step) => step.done)).toBe(true);
    });

    it('din setări, pașii de profil dau notificare, iar cei de chestionar nu', async () => {
      await feed.syncProfile(user('ana', { city: 'Iași', prefs: { genres: ['rock'] } }));
      expect(await feed.notifications(ana)).toMatchObject([{ kind: 'points', points: EARN.city, reason: 'city' }]);
    });

    it('nu ia înapoi și nu dublează punctele primite după regulile vechi', async () => {
      await store.award('ana', 'profile:taste', 30);
      await store.award('ana', 'review:craciun-la-subsol', 50);
      expect(await feed.syncProfile(user('ana', { taste: { a: 0.45 } }), true)).toBe(0);
      expect(await feed.create(ana, 'craciun-la-subsol', 'Super', 5)).toMatchObject({ earned: 0 });
      expect(await points(ana)).toBe(80);
    });

    it('acordă atomic: aceeași cheie cerută de două ori deodată se plătește o dată', async () => {
      const limit = { day: '2026-12-12', kind: 'like', perKind: 5, overall: 15 };
      const given = await Promise.all([store.award('ana', 'like:p1', 1, limit), store.award('ana', 'like:p1', 1, limit)]);
      expect(given.sort()).toEqual([0, 1]);
    });

    it('socoteala plafonului: parțial la margine, nimic peste, de la zero în ziua următoare', () => {
      const record = { userId: 'ana', earned: { vechi: 3 }, spent: 0, daily: { day: '2026-12-12', total: 14, kinds: { post: 3 } } };
      const limit = { day: '2026-12-12', kind: 'post', perKind: 6, overall: 15 };
      expect(grant(record, 'vechi', 3, limit)).toBeUndefined();
      expect(grant(record, 'nou', 3, limit)).toEqual({ points: 1, daily: { day: '2026-12-12', total: 15, kinds: { post: 4 } } });
      expect(grant({ ...record, daily: { ...record.daily, total: 15 } }, 'nou', 3, limit)).toBeUndefined();
      expect(grant(record, 'nou', 3, { ...limit, perKind: 3 })).toBeUndefined();
      expect(grant(record, 'nou', 3, { ...limit, day: '2026-12-13' }))
        .toEqual({ points: 3, daily: { day: '2026-12-13', total: 3, kinds: { post: 3 } } });
      expect(grant(record, 'nou', 3)).toEqual({ points: 3 });
      expect(grant(record, 'nou', 0)).toBeUndefined();
    });

    it('un cod de reducere cere zile întregi de activitate, nu un profil completat', () => {
      const once = ONCE.reduce((sum, kind) => sum + EARN[kind], 0);
      expect(once).toBe(70);
      expect([...PROFILE_STEPS, ...QUIZ_STEPS, ...GROUP_STEPS]).toEqual([...ONCE]);
      const [small, medium, large] = REWARDS;
      // Tot ce se ia o singură dată nu ajunge nici la jumătate din cel mai mic cod.
      expect(once).toBeLessThan(small.cost / 2);
      // Plafoanele pe fel sunt sub plafonul zilei doar împreună: niciun fel singur nu îl umple.
      for (const cap of Object.values(DAILY)) expect(cap).toBeLessThan(DAILY_CAP);
      expect(Object.values(DAILY).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(DAILY_CAP);
      const days = (cost: number, have = 0) => Math.ceil((cost - have) / DAILY_CAP);
      expect(days(small.cost, once)).toBe(6);
      expect([days(small.cost), days(medium.cost), days(large.cost)]).toEqual([10, 20, 40]);
      // Reducerea mai mare nu e mai ieftină pe procent decât cea mică.
      expect(medium.cost / medium.percent).toBeGreaterThanOrEqual(small.cost / small.percent);
      // O recenzie cu bilet ajută, dar nu cumpără singură un cod.
      expect(EARN.review).toBeLessThan(small.cost / 3);
    });
  });

  it('nu dă coduri fără destule puncte', async () => {
    expect(await feed.redeem(ana, REWARDS[0].cost)).toBeUndefined();
  });

  it('la ștergerea contului dispar postările, aprecierile și punctele', async () => {
    const id = await post(ana, 'Pa', 'manele-la-subsol');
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
