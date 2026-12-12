import { randomBytes } from 'node:crypto';
import { mergeTaste, tasteFromInterview, tasteFromPlays, tookQuiz, type FanPrefs } from '@/domain/taste';
import { getArtists } from '../catalog';
import type { AuthGateway, Provider, UserChanges, UserRecord, UserStore } from './types';

/** Maximul acceptat de Firebase pentru un cookie de sesiune: două săptămâni. */
export const SESSION_MS = 14 * 24 * 60 * 60 * 1000;

export type SignInResult = { userId: string } | { error: 'already-linked' };

const slug = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'fan';

export class Accounts {
  constructor(private readonly auth: AuthGateway, private readonly users: UserStore) {}

  async fromSession(cookie: string | undefined): Promise<UserRecord | undefined> {
    const id = cookie && (await this.auth.verifySession(cookie));
    return id ? this.users.get(id) : undefined;
  }

  /** Intră în cont sau, dacă există deja o sesiune, leagă serviciul de contul curent. */
  async signIn(
    identity: { provider: Provider; externalId: string; name: string; idToken?: string },
    current?: UserRecord,
  ): Promise<SignInResult> {
    const { provider, externalId, name, idToken } = identity;
    if (current) {
      // Firestore este verificat primul, ca un refuz să nu lase Firebase Auth legat pe jumătate.
      const owner = await this.users.byLink(provider, externalId);
      if (owner && owner !== current.id) return { error: 'already-linked' };
      if (idToken && (await this.auth.signInWithGoogle(idToken, current.id)) === 'already-linked') {
        return { error: 'already-linked' };
      }
      const linked = await this.users.link(current.id, provider, externalId);
      return linked ? { userId: current.id } : { error: 'already-linked' };
    }
    const existing = await this.users.byLink(provider, externalId);
    const userId = idToken
      ? await this.auth.signInWithGoogle(idToken)
      : (existing ?? (await this.auth.createUser(name)));
    if (userId === 'already-linked') return { error: 'already-linked' };
    await this.ensureUser(userId, name);
    const linked = await this.users.link(userId, provider, externalId);
    return linked ? { userId } : { error: 'already-linked' };
  }

  async signInLocally(name: string): Promise<string> {
    const userId = await this.auth.createUser(name);
    await this.ensureUser(userId, name);
    return userId;
  }

  /** Chestionarul se deschide după autentificare cât timp nu știm ce ascultă. */
  async needsTaste(userId: string): Promise<boolean> {
    const user = await this.users.get(userId);
    return !!user && !tookQuiz(user.taste, user.prefs);
  }

  createSession(userId: string) {
    return this.auth.createSession(userId);
  }

  endSessions(userId: string) {
    return this.auth.endSessions(userId);
  }

  /** `otherWay`: contul are și altă cale de intrare decât serviciile legate (parola de organizator). */
  async unlink(user: UserRecord, provider: Provider, otherWay = false): Promise<'ok' | 'last-link'> {
    if (!user.links[provider]) return 'ok';
    if (!otherWay && Object.keys(user.links).length < 2) return 'last-link';
    if (provider === 'google') await this.auth.unlinkGoogle(user.id);
    await this.users.unlink(user.id, provider);
    return 'ok';
  }

  async saveInterview(user: UserRecord, picked: string[], favourites: string[]): Promise<boolean> {
    const known = new Set([...(await getArtists()).values()].filter((a) => !a.fictional).map((a) => a.id));
    const taste = tasteFromInterview(picked, favourites, known, user.taste);
    // Doar id-uri necunoscute: cererea e greșită. O listă goală e un răspuns bun: nu a ales pe nimeni.
    if (picked.length > 0 && Object.keys(taste).length === 0) return false;
    await this.users.update(user.id, { taste });
    return true;
  }

  /** Schimbă doar răspunsurile trimise; celelalte rămân. Întoarce ce s-a salvat. */
  async savePrefs(user: UserRecord, changes: FanPrefs): Promise<FanPrefs> {
    const prefs = { ...user.prefs, ...changes };
    await this.users.update(user.id, { prefs });
    return prefs;
  }

  /** Întoarce câți artiști din istoric există în catalog. */
  async importPlays(user: UserRecord, counts: Record<string, number>): Promise<number> {
    const found = tasteFromPlays(counts, (await getArtists()).values());
    const total = Object.keys(found).length;
    if (total) await this.users.update(user.id, { taste: mergeTaste(user.taste, found) });
    return total;
  }

  update(user: UserRecord, changes: UserChanges) {
    return this.users.update(user.id, changes);
  }

  /** Conturile existente, în ordinea cerută; cele șterse lipsesc. */
  async byIds(ids: string[]): Promise<UserRecord[]> {
    const found = await Promise.all(ids.map((id) => this.users.get(id)));
    return found.filter((user) => user !== undefined);
  }

  /** Profilul cuiva, dacă e public sau dacă îl cere chiar proprietarul. */
  async profile(handle: string, viewer?: UserRecord): Promise<UserRecord | undefined> {
    const user = await this.users.byHandle(handle);
    return user && (user.isPublic || user.id === viewer?.id) ? user : undefined;
  }

  photo(user: UserRecord) {
    return this.users.photo(user.id);
  }

  async setPhoto(user: UserRecord, data: Buffer | null): Promise<void> {
    await this.users.setPhoto(user.id, data);
    await this.users.update(user.id, { photo: data ? randomBytes(4).toString('hex') : '' });
  }

  async delete(user: UserRecord): Promise<void> {
    // Datele întâi: dacă pasul al doilea eșuează, rămâne un cont gol, nu date orfane.
    await this.users.delete(user.id);
    await this.auth.deleteUser(user.id);
  }

  private ensureUser(id: string, name: string) {
    const displayName = name.trim().slice(0, 40) || 'Fan';
    return this.users.create({
      id,
      handle: `${slug(displayName)}-${randomBytes(3).toString('hex')}`,
      displayName,
      taste: {},
      attended: [],
      // Profilul este privat până când utilizatorul alege altfel.
      isPublic: false,
      showArtists: true,
      showEvents: true,
      links: {},
      createdAt: new Date().toISOString(),
    });
  }
}
