import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryAuth, MemoryUserStore } from '@/server/accounts/memory';
import { Accounts } from '@/server/accounts/service';

const google = (sub: string) => ({ provider: 'google' as const, externalId: sub, name: 'Ană', idToken: sub });
const spotify = (id: string) => ({ provider: 'spotify' as const, externalId: id, name: 'Ana' });

describe('Accounts', () => {
  let service: Accounts;
  const enter = async (identity: ReturnType<typeof google> | ReturnType<typeof spotify>) => {
    const result = await service.signIn(identity);
    if ('error' in result) throw new Error(result.error);
    return (await service.fromSession(await service.createSession(result.userId)))!;
  };
  beforeEach(() => {
    service = new Accounts(new MemoryAuth(), new MemoryUserStore());
  });

  it('întoarce același cont la a doua autentificare', async () => {
    expect((await enter(google('g1'))).id).toBe((await enter(google('g1'))).id);
    expect((await enter(spotify('s1'))).id).toBe((await enter(spotify('s1'))).id);
  });

  it('leagă ambele servicii de același cont, în orice ordine', async () => {
    const a = await enter(google('g1'));
    expect(await service.signIn(spotify('s1'), a)).toEqual({ userId: a.id });
    expect((await enter(spotify('s1'))).id).toBe(a.id);
    const b = await enter(spotify('s2'));
    expect(await service.signIn(google('g2'), b)).toEqual({ userId: b.id });
    expect((await enter(google('g2'))).id).toBe(b.id);
  });

  it('nu fură un serviciu legat de alt cont', async () => {
    await enter(spotify('s1'));
    await enter(google('g1'));
    const other = await enter(google('g2'));
    expect(await service.signIn(spotify('s1'), other)).toEqual({ error: 'already-linked' });
    expect(await service.signIn(google('g1'), other)).toEqual({ error: 'already-linked' });
  });

  it('nu lasă contul fără nicio metodă de autentificare', async () => {
    const user = await enter(google('g1'));
    expect(await service.unlink(user, 'google')).toBe('last-link');
    await service.signIn(spotify('s1'), user);
    const both = await enter(google('g1'));
    expect(await service.unlink(both, 'google')).toBe('ok');
    expect((await enter(spotify('s1'))).links).toEqual({ spotify: 's1' });
  });

  it('păstrează doar artiștii cunoscuți, oricâți ar fi', async () => {
    const user = await enter(google('g1'));
    expect(await service.saveInterview(user, ['inventat'], [])).toBe(false);
    expect(await service.saveInterview(user, ['ian', 'inventat'], [])).toBe(true);
    expect((await enter(google('g1'))).taste).toEqual({ ian: 0.45 });
    // Lista golită e și ea un răspuns.
    expect(await service.saveInterview(user, [], [])).toBe(true);
    expect((await enter(google('g1'))).taste).toEqual({});
    expect(await service.saveInterview(user, ['ian', 'azteca', 'deliric'], ['ian'])).toBe(true);
    expect((await enter(google('g1'))).taste).toEqual({ ian: 1, azteca: 0.45, deliric: 0.45 });
  });

  it('cere chestionarul doar cât timp nu știe ce ascultă utilizatorul', async () => {
    const user = await enter(google('g1'));
    expect(await service.needsTaste(user.id)).toBe(true);
    // Și cine a răspuns numai cu nu a trecut prin chestionar.
    await service.savePrefs(user, { refused: ['manele'] });
    expect(await service.needsTaste(user.id)).toBe(false);
    await service.savePrefs(user, {});
    await service.saveInterview(user, ['ian', 'azteca', 'deliric'], []);
    // Răspunsurile celelalte se adaugă pe rând, fără să le șteargă pe cele dinainte.
    expect(await service.savePrefs(user, { genres: ['trap'] })).toEqual({ genres: ['trap'] });
    const withGenres = await enter(google('g1'));
    expect(await service.savePrefs(withGenres, { travel: 'near', budget: 250 })).toEqual({ genres: ['trap'], travel: 'near', budget: 250 });
    expect((await enter(google('g1'))).prefs).toEqual({ genres: ['trap'], travel: 'near', budget: 250 });
    expect(await service.needsTaste(user.id)).toBe(false);
  });

  it('ține profilul privat până când utilizatorul îl publică', async () => {
    const user = await enter(google('g1'));
    expect(user.handle).toMatch(/^ana-[0-9a-f]{6}$/);
    expect(await service.profile(user.handle)).toBeUndefined();
    await service.update(user, { isPublic: true });
    expect((await service.profile(user.handle))?.id).toBe(user.id);
  });

  it('ieșirea și ștergerea închid sesiunile', async () => {
    const user = await enter(google('g1'));
    const session = await service.createSession(user.id);
    await service.endSessions(user.id);
    expect(await service.fromSession(session)).toBeUndefined();
    const again = await service.createSession(user.id);
    await service.delete(user);
    expect(await service.fromSession(again)).toBeUndefined();
    expect((await enter(google('g1'))).id).not.toBe(user.id);
  });
});
