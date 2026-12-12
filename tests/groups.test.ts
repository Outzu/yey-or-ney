import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_FANS } from '@/data/fans';
import { INFLUENCER_GROUPS } from '@/data/influencer-groups';
import { FAN_PHOTOS } from '@/data/fan-photos';
import { EVENTS } from '@/data/events';
import { ARTISTS } from '@/data/artists';
import type { GroupData, GroupView, PublicGroupData } from '@/domain/api';
import { averageTaste, groupChemistry, groupScore, normalizeCode } from '@/domain/group';
import { MemoryAuth, MemoryUserStore } from '@/server/accounts/memory';
import { Accounts } from '@/server/accounts/service';
import type { UserRecord } from '@/server/accounts/types';
import { handleGet } from '@/server/api';
import { MemoryGroupStore } from '@/server/groups/memory';
import { Groups, MAX_MEMBERS, demoGroup } from '@/server/groups/service';

describe('groupScore', () => {
  it('ia 60% din medie și 40% din cel mai mic scor', () => {
    expect(groupScore([90, 90])).toBe(90);
    // media 70, minimul 50: 0.6 * 70 + 0.4 * 50 = 62
    expect(groupScore([90, 50])).toBe(62);
    expect(groupScore([80])).toBe(80);
    expect(groupScore([])).toBe(0);
  });

  it('nu lasă media să ascundă un prieten nemulțumit', () => {
    const hated = groupScore([100, 100, 100, 0]);
    expect(hated).toBe(45);
    expect(hated).toBeLessThan((100 + 100 + 100 + 0) / 4);
  });
});

describe('groupChemistry', () => {
  const artists = new Map(ARTISTS.map((artist) => [artist.id, artist]));
  it('e 100 pentru aceleași genuri, 0 pentru genuri străine și simetrică', () => {
    expect(groupChemistry({ metallica: 1 }, { metallica: 0.5 }, artists)).toBe(100);
    expect(groupChemistry({ 'florin-salam': 1 }, { 'amelie-lens': 1 }, artists)).toBe(0);
    const a = { metallica: 1, inna: 0.4 };
    const b = { korn: 0.6, 'dj-snake': 1 };
    expect(groupChemistry(a, b, artists)).toBe(groupChemistry(b, a, artists));
  });
  it('nu inventează o potrivire fără artiști', () => {
    expect(groupChemistry({}, { metallica: 1 }, artists)).toBeNull();
    expect(groupChemistry({ metallica: 1 }, averageTaste([]), artists)).toBeNull();
  });
  it('averageTaste face media, nu suma', () => {
    expect(averageTaste([{ korn: 1 }, { korn: 0.5, inna: 1 }])).toEqual({ korn: 0.75, inna: 0.5 });
  });
});

describe('normalizeCode', () => {
  it('acceptă litere mici, spații și cratime, dar nu caractere ambigue', () => {
    expect(normalizeCode(' abc-234 ')).toBe('ABC234');
    expect(normalizeCode('ABC10O')).toBeUndefined();
    expect(normalizeCode('ABC23')).toBeUndefined();
  });
});

describe('Groups', () => {
  let accounts: Accounts;
  let groups: Groups;
  const signUp = async (name: string, taste: Record<string, number> = { ian: 1, azteca: 0.5, deliric: 0.5 }) => {
    const id = await accounts.signInLocally(name);
    const user = (await accounts.byIds([id]))[0]!;
    await accounts.update(user, { taste });
    return (await accounts.byIds([id]))[0]!;
  };
  const codeOf = async (user: UserRecord, id: string) => (await groups.view(user, id))!.code!;

  beforeEach(() => {
    accounts = new Accounts(new MemoryAuth(), new MemoryUserStore());
    groups = new Groups(new MemoryGroupStore(), (ids) => accounts.byIds(ids));
  });

  it('creează un grup, invită prin cod și arată grupul doar membrilor', async () => {
    const ana = await signUp('Ana');
    const bogdan = await signUp('Bogdan');
    const id = (await groups.create(ana, '  Gașca  '))!;
    const code = await codeOf(ana, id);

    expect(await groups.view(bogdan, id)).toBeUndefined();
    expect(await groups.invite(code, bogdan)).toMatchObject({ name: 'Gașca', owner: 'Ana', members: 1, isMember: false });
    expect(await groups.join(bogdan, code)).toEqual({ id });
    expect(await groups.join(bogdan, code)).toEqual({ id });

    const view = (await groups.view(bogdan, id))!;
    expect(view.members.map((m) => [m.name, m.kind])).toEqual([['Ana', 'friend'], ['Bogdan', 'you']]);
    expect(view.isOwner).toBe(false);
    expect(await groups.join(bogdan, 'ZZZZZZ')).toEqual({ error: 'not-found' });
  });

  it('calculează scorul grupului din scorurile membrilor', async () => {
    const ana = await signUp('Ana', { 'florin-salam': 1, 'tzanca-uraganu': 0.9 });
    const radu = await signUp('Radu', { 'charlotte-de-witte': 1, 'boris-brejcha': 0.9 });
    const id = (await groups.create(ana, 'Mix'))!;
    await groups.join(radu, await codeOf(ana, id));

    const { events } = (await groups.view(ana, id))!;
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      const scores = event.members.map((m) => m.score);
      expect(event.score).toBe(groupScore(scores));
      expect(event.leastSatisfied.score).toBe(Math.min(...scores));
    }
    const sorted = events.map((e) => e.score);
    expect(sorted).toEqual([...sorted].sort((a, b) => b - a));
  });

  it('lasă deoparte membrii fără artiști și adaugă prietenii demo la cerere', async () => {
    const ana = await signUp('Ana');
    const empty = await signUp('Gol', {});
    const id = (await groups.create(ana, 'Test'))!;
    await groups.join(empty, await codeOf(ana, id));

    let view = (await groups.view(ana, id))!;
    expect(view.members.find((m) => m.name === 'Gol')?.hasTaste).toBe(false);
    // Singură în grup (celălalt nu are artiști): nu e cu cine compara.
    expect(view.chemistry).toBeNull();
    expect(view.events[0]!.members.map((m) => m.name)).toEqual(['Ana']);

    expect(await groups.setDemoFriends(ana, id, true)).toBe(true);
    view = (await groups.view(ana, id))!;
    expect(view.demoFriends).toBe(true);
    expect(view.members.filter((m) => m.kind === 'demo')).toHaveLength(DEMO_FANS.length);
    expect(view.events[0]!.members).toHaveLength(1 + DEMO_FANS.length);
    // Cu prieteni în grup apare chimia: gusturile ei față de media celorlalți.
    expect(view.chemistry).toBeGreaterThanOrEqual(0);
    expect(view.chemistry).toBeLessThanOrEqual(100);
  });

  it('predă grupul când pleacă proprietarul și îl șterge când pleacă toți', async () => {
    const ana = await signUp('Ana');
    const bogdan = await signUp('Bogdan');
    const id = (await groups.create(ana, 'Test'))!;
    await groups.join(bogdan, await codeOf(ana, id));

    expect(await groups.delete(bogdan, id)).toBe(false);
    await groups.leave(ana, id);
    expect((await groups.view(bogdan, id))!.isOwner).toBe(true);
    await groups.removeUser(bogdan.id);
    expect(await groups.list(bogdan)).toEqual([]);
    expect(await groups.view(bogdan, id)).toBeUndefined();
  });

  it('arată poza și artiștii altui membru doar dacă are profilul public', async () => {
    const ana = await signUp('Ana');
    const bogdan = await signUp('Bogdan', { metallica: 1, korn: 0.5, inna: 0.2 });
    await accounts.setPhoto(bogdan, Buffer.from('poza'));
    const id = (await groups.create(ana, 'Test'))!;
    await groups.join(bogdan, await codeOf(ana, id));
    const seen = async () => (await groups.view(ana, id))!.members[1]!;

    expect(await seen()).toMatchObject({ photo: null, artists: [], hasTaste: true });
    await accounts.update(bogdan, { isPublic: true });
    expect(await seen()).toMatchObject({ artists: ['Metallica', 'Korn'] });
    expect((await seen()).photo).toContain('/api/photos/');
    await accounts.update(bogdan, { showArtists: false });
    expect((await seen()).artists).toEqual([]);
  });

  it('grupul public se găsește și primește oameni fără cod; cel privat nu', async () => {
    const ana = await signUp('Ana');
    const bogdan = await signUp('Bogdan');
    const open = (await groups.create(ana, 'Deschis', true))!;
    const closed = (await groups.create(ana, 'Închis'))!;
    const listed = (await groups.listPublic()).map((group) => group.id);
    expect(listed).toContain(open);
    expect(listed).not.toContain(closed);
    expect(await groups.view(undefined, closed)).toBeUndefined();
    expect(await groups.joinPublic(bogdan, closed)).toEqual({ error: 'not-found' });
    expect(await groups.view(undefined, open)).toMatchObject({ isPublic: true, isMember: false, code: null });
    expect(await groups.joinPublic(bogdan, open)).toEqual({ id: open });
    expect(await groups.view(bogdan, open)).toMatchObject({ isMember: true, isOwner: false, memberCount: 2 });

    expect(await groups.setPublic(bogdan, open, false)).toBe(false);
    expect(await groups.setPublic(ana, open, false)).toBe(true);
    expect(await groups.view(undefined, open)).toBeUndefined();
  });

  it('grupul public nu dă în vileag membrii cu profil privat', async () => {
    const ana = await signUp('Ana Secreta', { metallica: 1, korn: 0.5 });
    const id = (await groups.create(ana, 'Deschis', true))!;
    const seen = (await groups.view(undefined, id, { inna: 1 })) as PublicGroupData;
    expect(seen).toMatchObject({ owner: null, members: [], topArtists: [], genres: [], memberCount: 1 });
    expect(JSON.stringify([seen, await groups.listPublic()])).not.toContain('Secreta');
    await accounts.update(ana, { isPublic: true });
    const now = (await groups.view(undefined, id, { inna: 1 })) as PublicGroupData;
    expect(now.owner?.name).toBe('Ana Secreta');
    expect(now.topArtists[0]?.name).toBe('Metallica');
  });

  it('în grupurile influencerilor se intră și se iese, iar nimeni nu le poate prelua', async () => {
    const ana = await signUp('Ana');
    const demo = INFLUENCER_GROUPS[0]!;
    expect(await groups.joinPublic(ana, demo.id)).toEqual({ id: demo.id });
    expect(await groups.view(ana, demo.id)).toMatchObject({
      isMember: true, isOwner: false, demo: true, memberCount: demo.simulatedMembers + 1,
    });
    expect((await groups.list(ana))[0]).toMatchObject({ id: demo.id, isOwner: false });
    expect((await groups.listPublic()).filter((group) => group.id === demo.id)).toHaveLength(1);
    expect(await groups.delete(ana, demo.id)).toBe(false);
    expect(await groups.setPublic(ana, demo.id, false)).toBe(false);
    expect(await groups.leave(ana, demo.id)).toBe(true);
    expect(await groups.view(ana, demo.id)).toMatchObject({ isMember: false, memberCount: demo.simulatedMembers });
  });

  it('poza grupului o schimbă doar proprietarul și o văd doar membrii', async () => {
    const ana = await signUp('Ana');
    const bogdan = await signUp('Bogdan');
    const id = (await groups.create(ana, 'Test'))!;
    const jpeg = Buffer.from('poza');
    expect(await groups.setPhoto(bogdan, id, jpeg)).toBe(false);
    expect(await groups.setPhoto(ana, id, jpeg)).toBe(true);
    expect(await groups.photo(bogdan, id)).toBeUndefined();
    await groups.join(bogdan, await codeOf(ana, id));
    expect(await groups.setPhoto(bogdan, id, jpeg)).toBe(false);
    expect(await groups.photo(bogdan, id)).toEqual(jpeg);
    expect((await groups.list(bogdan))[0]!.photo).toContain(`/api/groups/${id}/photo?v=`);
  });

  it('nu primește mai mult de MAX_MEMBERS membri', async () => {
    const owner = await signUp('Ana');
    const id = (await groups.create(owner, 'Mare'))!;
    const code = await codeOf(owner, id);
    for (let i = 1; i < MAX_MEMBERS; i++) {
      expect(await groups.join(await signUp(`Fan ${i}`), code)).toEqual({ id });
    }
    expect(await groups.join(await signUp('În plus'), code)).toEqual({ error: 'full' });
  });
});

describe('grupurile influencerilor', () => {
  it('folosesc artiști, evenimente, fani și poze care există', () => {
    const artists = new Set(ARTISTS.map((artist) => artist.id));
    const events = new Set(EVENTS.map((event) => event.slug));
    const fans = new Set(DEMO_FANS.map((fan) => fan.id));
    for (const group of INFLUENCER_GROUPS) {
      for (const id of Object.keys(group.taste)) expect(artists, id).toContain(id);
      for (const slug of [...group.going, ...group.posts.flatMap((post) => post.event ?? [])]) expect(events, slug).toContain(slug);
      for (const { fan } of group.posts.flatMap((post) => [post, ...(post.comments ?? [])])) expect(fans).toContain(fan);
      // Persoana reală pusă ca exemplu are poză doar dacă avem una cu drept de folosire.
      if (!group.influencer.real) expect(FAN_PHOTOS).toHaveProperty(group.influencer.photo);
    }
    for (const id of fans) expect(FAN_PHOTOS).toHaveProperty(id);
  });

  it('se văd și fără cont, cu evenimentele influencerului primele', async () => {
    const { body } = (await handleGet('/api/groups/gasca-dariei', 'demo-fan=denis')) as { body: GroupView };
    expect(body).toMatchObject({ isPublic: true, demo: true, isMember: false });
    const events = (body as PublicGroupData).events;
    expect(events.slice(0, 2).every((event) => event.hostGoing)).toBe(true);
  });
});

describe('grupul demo', () => {
  it('pune fanul ales alături de ceilalți fani demo', async () => {
    const group = await demoGroup(DEMO_FANS[1]);
    expect(group.id).toBeNull();
    expect(group.members[0]).toMatchObject({ name: DEMO_FANS[1].name, kind: 'you', hasTaste: true, artists: ['Florin Salam', 'Tzancă Uraganu'] });
    expect(group.members).toHaveLength(DEMO_FANS.length);
  });

  it('e disponibil prin /api fără cont, iar grupurile reale nu', async () => {
    const result = await handleGet('/api/groups/demo', 'demo-fan=radu');
    expect(result.status).toBe(200);
    expect((result as { body: GroupData }).body.members[0]?.name).toBe('Radu');
    expect(await handleGet('/api/groups', '')).toMatchObject({ status: 200, body: { groups: null } });
    expect(await handleGet('/api/groups/abc123', '')).toEqual({ status: 404 });
  });
});
