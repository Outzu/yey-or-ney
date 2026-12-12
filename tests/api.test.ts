import { describe, expect, it } from 'vitest';
import type { EventCardData, EventDetailsData, EventSearchData, SessionData } from '@/domain/api';
import { INFLUENCER_GROUPS } from '@/data/influencer-groups';
import { handleGet } from '@/server/api';

const get = async <T>(path: string, cookies = '') => {
  const result = await handleGet(path, cookies);
  return (result.status === 200 ? result.body : undefined) as T;
};

describe('/api', () => {
  it('pornește în română și acceptă doar valori cunoscute din cookie', async () => {
    expect((await get<SessionData>('/api/session')).locale).toBe('ro');
    expect((await get<SessionData>('/api/session', 'demo-fan=denis; locale=en'))).toMatchObject({
      locale: 'en', fan: { id: 'denis' },
    });
    expect((await get<SessionData>('/api/session', 'locale=xx; demo-fan=__proto__'))).toMatchObject({
      locale: 'ro', fan: { id: 'ilinca' },
    });
  });

  it('nu trimite browserului gusturile brute ale fanilor', async () => {
    expect(JSON.stringify(await get('/api/session'))).not.toContain('taste');
  });

  it('răspunde null, nu eroare, când un vizitator cere contul', async () => {
    expect(await handleGet('/api/account', '')).toEqual({ status: 200, body: null });
  });

  it('ordonează evenimentele după scor', async () => {
    const scores = (await get<EventCardData[]>('/api/for-you', 'demo-fan=denis')).map((e) => e.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('caută fără diacritice în titlu, oraș, artiști și genuri, cronologic', async () => {
    const { events: all } = await get<EventSearchData>('/api/events');
    const dates = all.map((event) => event.startDate);
    expect(dates).toEqual([...dates].sort());
    const slugs = async (q: string) =>
      (await get<EventSearchData>(`/api/events?q=${encodeURIComponent(q)}`)).events.map((e) => e.slug);
    expect(await slugs('BUCURESTI manele')).toContain('manele-la-subsol');
    expect(await slugs('nelu subsol')).toEqual(['manele-la-subsol', 'sapte-coline-fest-2027', 'neon-pe-bega', 'ponton-fest-2027']);
    expect(await slugs('nu exista asa ceva')).toEqual([]);
  });

  it('filtrează după gen, oraș și dată și oferă doar opțiuni existente', async () => {
    const found = await get<EventSearchData>('/api/events?trecute=1&gen=sport&oras=Constan%C8%9Ba&dela=2026-12-01&panala=2026-12-31');
    expect(found.events.map((e) => e.slug)).toEqual(['farul-fcsb-2026-12-04']);
    expect(found.cities).toContain('Brașov');
    expect(found.genres).toContain('theatre');
    expect((await get<EventSearchData>('/api/events?gen=__proto__')).events).toEqual([]);
  });

  it('dă detaliile unui eveniment și 404 pentru unul necunoscut', async () => {
    const event = await get<EventDetailsData>('/api/events/neon-pe-bega', 'demo-fan=denis');
    expect(event.schedule).toHaveLength(2);
    expect(event.plan.flatMap((d) => d.sets).every((s) => s.inPlan)).toBe(true);
    expect(await handleGet('/api/events/nu-exista', '')).toEqual({ status: 404 });
    expect(await handleGet('/api/altceva', '')).toEqual({ status: 404 });
  });
});

it('vizitatorul nu primește chimia cu un grup public: nu îi știm gusturile', async () => {
  const id = INFLUENCER_GROUPS[0]!.id;
  expect(await get<{ chemistry: number | null }>(`/api/groups/${id}`, '')).toMatchObject({ chemistry: null });
});

it('„În tendințe” pune întâi evenimentele alese, apoi pe cele reale, și nu ține cont de filtre', async () => {
  const all = await get<EventSearchData>('/api/events');
  const filtered = await get<EventSearchData>('/api/events?oras=Sibiu');
  expect(all.trending).toHaveLength(4);
  expect(filtered.trending.map((e) => e.slug)).toEqual(all.trending.map((e) => e.slug));
  const { events } = await get<{ events: { slug: string | null }[] }>('/api/feed');
  const discussed = new Set(events.map((group) => group.slug));
  expect(all.trending.slice(0, 2).map((e) => e.slug)).toEqual(['beach-please-2027', 'nibiru-nebula-x-2027']);
  expect(all.trending.every((e) => !e.fictional)).toBe(true);
  void discussed;
});
