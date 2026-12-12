import { randomUUID } from 'node:crypto';
import type { AuthGateway, Provider, UserRecord, UserStore } from './types';

export class MemoryUserStore implements UserStore {
  private readonly users = new Map<string, UserRecord>();
  private readonly photos = new Map<string, Buffer>();

  async get(id: string) {
    const user = this.users.get(id);
    return user && structuredClone(user);
  }
  async byHandle(handle: string) {
    return [...this.users.values()].map((u) => structuredClone(u)).find((u) => u.handle === handle);
  }
  async byLink(provider: Provider, externalId: string) {
    return [...this.users.values()].find((u) => u.links[provider] === externalId)?.id;
  }
  async create(user: UserRecord) {
    if (!this.users.has(user.id)) this.users.set(user.id, structuredClone(user));
    return (await this.get(user.id))!;
  }
  async update(id: string, changes: Partial<UserRecord>) {
    const user = this.users.get(id);
    if (user) this.users.set(id, { ...user, ...structuredClone(changes) });
  }
  async link(id: string, provider: Provider, externalId: string) {
    const owner = await this.byLink(provider, externalId);
    if (owner && owner !== id) return false;
    const user = this.users.get(id);
    if (user) user.links[provider] = externalId;
    return true;
  }
  async unlink(id: string, provider: Provider) {
    delete this.users.get(id)?.links[provider];
  }
  async photo(id: string) {
    return this.photos.get(id);
  }
  async setPhoto(id: string, data: Buffer | null) {
    if (data) this.photos.set(id, data);
    else this.photos.delete(id);
  }
  async delete(id: string) {
    this.photos.delete(id);
    this.users.delete(id);
  }
}

export class MemoryAuth implements AuthGateway {
  private readonly sessions = new Map<string, string>();
  /** idToken Google -> cont; în teste, token-ul este chiar identitatea. */
  private readonly google = new Map<string, string>();

  async createUser() {
    return randomUUID();
  }
  async signInWithGoogle(idToken: string, linkTo?: string) {
    const owner = this.google.get(idToken);
    if (linkTo && owner && owner !== linkTo) return 'already-linked';
    const id = owner ?? linkTo ?? randomUUID();
    this.google.set(idToken, id);
    return id;
  }
  async unlinkGoogle(id: string) {
    for (const [token, owner] of this.google) if (owner === id) this.google.delete(token);
  }
  async createSession(id: string) {
    const cookie = randomUUID();
    this.sessions.set(cookie, id);
    return cookie;
  }
  async verifySession(cookie: string) {
    return this.sessions.get(cookie);
  }
  async endSessions(id: string) {
    for (const [cookie, owner] of this.sessions) if (owner === id) this.sessions.delete(cookie);
  }
  async deleteUser(id: string) {
    await this.endSessions(id);
    await this.unlinkGoogle(id);
  }
}
