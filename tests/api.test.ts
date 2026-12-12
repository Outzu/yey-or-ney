import { describe, expect, it } from 'vitest';
import type { EventCardData, EventDetailsData, SessionData } from '@/domain/api';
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
    const all = await get<EventCardData[]>('/api/events');
    const dates = all.map((event) => event.startDate);
    expect(dates).toEqual([...dates].sort());
    const slugs = async (q: string) =>
      (await get<EventCardData[]>(`/api/events?q=${encodeURIComponent(q)}`)).map((e) => e.slug);
    expect(await slugs('BUCURESTI manele')).toContain('manele-la-subsol');
    expect(await slugs('nelu subsol')).toEqual(['manele-la-subsol', 'neon-pe-bega']);
    expect(await slugs('nu exista asa ceva')).toEqual([]);
  });

  it('dă detaliile unui eveniment și 404 pentru unul necunoscut', async () => {
    const event = await get<EventDetailsData>('/api/events/neon-pe-bega', 'demo-fan=denis');
    expect(event.schedule).toHaveLength(2);
    expect(event.plan.flatMap((d) => d.sets).every((s) => s.inPlan)).toBe(true);
    expect(await handleGet('/api/events/nu-exista', '')).toEqual({ status: 404 });
    expect(await handleGet('/api/altceva', '')).toEqual({ status: 404 });
  });
});
