import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEMO_ORGANIZER, type OrganizerData } from '@/domain/organizer';

/*
 * Rutele organizatorului, prin HTTP, cu conturi și vânzări în memorie. Modulele citesc mediul la import,
 * deci LOCAL_ACCOUNTS se pune înainte și importurile sunt dinamice.
 */
describe('rutele organizatorului', () => {
  let server: Server;
  let bare: Server;
  let origin = '';
  let bareOrigin = '';

  /** Un browser: ține minte cookie-urile primite. */
  const browser = (base = () => origin) => {
    const jar = new Map<string, string>();
    return {
      jar,
      async call(method: string, path: string, body?: unknown) {
        const response = await fetch(base() + path, {
          method, redirect: 'manual',
          headers: { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; '), ...(body ? { 'content-type': 'application/json' } : {}) },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        for (const cookie of response.headers.getSetCookie()) {
          const [name, value] = cookie.split(';')[0]!.split('=') as [string, string];
          if (value) jar.set(name, value);
          else jar.delete(name);
        }
        const text = await response.text();
        return { status: response.status, location: response.headers.get('location'), json: /^([{\[]|null$)/.test(text) ? JSON.parse(text) : text || null };
      },
    };
  };
  const asDemo = async (base?: () => string) => {
    const one = browser(base);
    expect((await one.call('POST', '/api/auth/organizer/login', DEMO_ORGANIZER)).status).toBe(204);
    return one;
  };
  const plan = {
    title: 'Seară de probă', description: '', city: 'Cluj-Napoca', venue: 'Sala mică', startDate: '2027-06-05', capacity: 500,
    price: 100, sets: [], budget: [], sponsors: [], tips: [],
  };

  beforeAll(async () => {
    vi.stubEnv('LOCAL_ACCOUNTS', '1');
    vi.resetModules();
    const { default: express } = await import('express');
    const [{ organizerRoutes }, { salesRoutes }, { accountRoutes }, { handleGet }] = await Promise.all([
      import('@/server/organizer-routes'), import('@/server/sales-routes'), import('@/server/account-routes'), import('@/server/api'),
    ]);
    const reads = async (req: import('express').Request, res: import('express').Response) => {
      const result = await handleGet(req.originalUrl, req.headers.cookie ?? '');
      if (result.status === 200) res.json(result.body);
      else res.sendStatus(result.status);
    };
    // Aceeași ordine ca în server.ts.
    const app = express().use('/api', organizerRoutes, salesRoutes, accountRoutes).get('/api/{*rest}', reads);
    // Fără paznicul din față: regulile contului demo trebuie să țină și în rutele propriu-zise.
    const unguarded = express().use('/api', accountRoutes);
    server = app.listen(0);
    bare = unguarded.listen(0);
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    bareOrigin = `http://127.0.0.1:${(bare.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
    bare.close();
    vi.unstubAllEnvs();
  });

  it('nu lasă contul demo să scrie în afara uneltelor, oricum ar fi scrisă adresa', async () => {
    const demo = await asDemo();
    expect((await demo.call('PATCH', '/api/account', { name: 'Altcineva' })).status).toBe(403);
    expect((await demo.call('DELETE', '/api/account', { confirm: 'x' })).status).toBe(403);
    expect((await demo.call('POST', '/api/sales/manele-la-subsol/reserve', { items: { general: 1 } })).status).toBe(403);
    expect((await demo.call('PUT', '/api/organizer/password', { current: DEMO_ORGANIZER.password, next: 'parola-noua-11' })).status).toBe(403);
    // Legarea unui serviciu e un GET: refuzată după nume, iar numele scris cu „%” nu ajunge la nicio rută.
    expect(await demo.call('GET', '/api/auth/google/callback?code=1&state=1')).toMatchObject({ status: 302, location: '/organizator' });
    expect((await demo.call('GET', '/api/auth/goog%6Ce/callback?code=1&state=1')).status).toBe(400);
    expect((await demo.call('GET', '/api/%61uth/google/callback?code=1&state=1')).status).toBe(400);
    expect((await demo.call('GET', '/api/music/sp%6Ftify/start')).status).toBe(400);
    expect((await demo.call('POST', '/api/organizer/drafts/a%2Fb', plan)).status).toBe(400);
  });

  it('refuză legarea și în rutele de cont, fără paznicul din față', async () => {
    const demo = await asDemo();
    const direct = browser(() => bareOrigin);
    for (const [name, value] of demo.jar) direct.jar.set(name, value);
    direct.jar.set('oauth', Buffer.from(JSON.stringify({ service: 'google', state: 's', verifier: 'v' })).toString('base64url'));
    expect(await direct.call('GET', '/api/auth/google/callback?code=1&state=s')).toMatchObject({ status: 302, location: '/organizator' });
    const { accounts } = await import('@/server/accounts');
    const { organizers } = await import('@/server/organizer');
    const record = await organizers()!.of((await accounts()!.fromSession(demo.jar.get('session')!))!);
    const [user] = await accounts()!.byIds([record!.userId]);
    expect(user!.links).toEqual({});
  });

  it('contul demo nu preia comenzile vizitatorului și nu vede biletele altora', async () => {
    const guest = browser();
    const reserved = await guest.call('POST', '/api/sales/manele-la-subsol/reserve', { items: { general: 1 } });
    expect(reserved.status).toBe(200);
    const order = (reserved.json as { order: string }).order;
    // Același browser intră apoi în contul demo și își deschide comanda și biletele.
    expect((await guest.call('POST', '/api/auth/organizer/login', DEMO_ORGANIZER)).status).toBe(204);
    expect((await guest.call('GET', `/api/orders/${order}`)).status).toBe(200);
    await guest.call('GET', '/api/tickets');
    const { sales } = await import('@/server/sales');
    expect((await sales()!.store.order(order))!.userId).toBe(`guest-${guest.jar.get('guest')}`);
    // Alt vizitator al contului demo nu ajunge la comandă.
    const other = await asDemo();
    expect((await other.call('GET', `/api/orders/${order}`)).status).toBe(404);
    expect((await other.call('GET', '/api/tickets')).json).toBeNull();
  });

  it('ciornele contului demo țin de browserul care le-a scris', async () => {
    const [one, other] = [await asDemo(), await asDemo()];
    const made = await one.call('POST', '/api/organizer/drafts', plan);
    expect(made.status).toBe(201);
    const { id } = made.json as { id: string };
    expect(one.jar.get('organizer-visitor')).toMatch(/^[\w-]{32}$/);
    expect(((await one.call('GET', '/api/organizer')).json as OrganizerData).drafts.map((draft) => draft.id)).toEqual([id]);
    expect(((await other.call('GET', '/api/organizer')).json as OrganizerData).drafts).toEqual([]);
    expect((await other.call('GET', `/api/organizer/drafts/${id}`)).status).toBe(404);
    expect((await other.call('PUT', `/api/organizer/drafts/${id}`, { ...plan, title: 'Anunț' })).status).toBe(404);
    expect((await other.call('DELETE', `/api/organizer/drafts/${id}`)).status).toBe(404);
    expect((await one.call('PUT', '/api/organizer/drafts/nu-e-id', plan)).status).toBe(404);
    expect((await one.call('PUT', `/api/organizer/drafts/${id}`, { ...plan, title: 'A mea' })).status).toBe(204);
    // Scrierile au limită pe adresă: 30 la un sfert de oră pentru vizitatorii demo.
    const statuses: number[] = [];
    for (let i = 0; i < 30; i++) statuses.push((await one.call('PUT', `/api/organizer/drafts/${id}`, plan)).status);
    expect(statuses).toContain(429);
    expect((await one.call('POST', '/api/organizer/drafts', plan)).status).toBe(429);
  });

  it('optimizarea are limită, iar un organizator cu parolă poate renunța la ultimul serviciu legat', async () => {
    const ana = browser();
    expect((await ana.call('POST', '/api/auth/organizer/signup', { name: 'Club', email: 'ana@exemplu.ro', password: 'parola-lunga-1' })).status).toBe(204);
    const sets = [
      { id: 'a', artistId: 'coma', stage: 'Mare', start: '2027-06-05T18:00', end: '2027-06-05T19:00' },
      { id: 'b', artistId: 'metallica', stage: 'Mică', start: '2027-06-05T18:00', end: '2027-06-05T19:00' },
    ];
    const { id } = (await ana.call('POST', '/api/organizer/drafts', { ...plan, sets })).json as { id: string };
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) statuses.push((await ana.call('POST', `/api/organizer/programs/${id}/optimize`, { fixed: [] })).status);
    expect(statuses.slice(0, 30).every((status) => status === 200)).toBe(true);
    expect(statuses[30]).toBe(429);

    const { accounts } = await import('@/server/accounts');
    const user = (await accounts()!.fromSession(ana.jar.get('session')!))!;
    // Fără parolă, ultimul serviciu legat nu se poate scoate; cu parolă de organizator, da.
    expect(await accounts()!.unlink({ ...user, links: { spotify: 'x' } }, 'spotify')).toBe('last-link');
    expect(await accounts()!.unlink({ ...user, links: { spotify: 'x' } }, 'spotify', true)).toBe('ok');
  });

});
