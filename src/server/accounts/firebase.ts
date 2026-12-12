import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, initializeFirestore, type Firestore } from 'firebase-admin/firestore';
import { env } from '../env';
import { SESSION_MS } from './service';
import type { AuthGateway, Provider, UserChanges, UserRecord, UserStore } from './types';

/** Cookie expirat, revocat sau falsificat, ori cont șters: vizitator, nu eroare. */
const SIGNED_OUT = new Set([
  'auth/session-cookie-expired', 'auth/session-cookie-revoked', 'auth/invalid-session-cookie',
  'auth/argument-error', 'auth/user-not-found', 'auth/user-disabled',
]);

/**
 * Cu cheia din fișier, sesiunile se semnează local. Fără fișier (App Hosting), semnarea trece prin
 * IAM Service Account Credentials API, care trebuie activat în proiect.
 */
const credential = () =>
  env.serviceAccountFile ? cert(env.serviceAccountFile) : applicationDefault();

const app = () => getApps()[0] ?? initializeApp({ credential: credential() });

let db: Firestore | undefined;
/** Firestore se poate inițializa o singură dată, deci conturile, grupurile și vânzările împart instanța. */
export const firestore = () => (db ??= initializeFirestore(app(), { preferRest: true }));

export class FirestoreUserStore implements UserStore {
  private readonly db = firestore();
  private readonly users = this.db.collection('users');

  private readonly photos = this.db.collection('photos');

  private identity(provider: Provider, externalId: string) {
    return this.db.collection('identities').doc(`${provider}_${encodeURIComponent(externalId)}`);
  }

  async get(id: string) {
    return (await this.users.doc(id).get()).data() as UserRecord | undefined;
  }
  async byHandle(handle: string) {
    const found = await this.users.where('handle', '==', handle).limit(1).get();
    return found.docs[0]?.data() as UserRecord | undefined;
  }
  async byLink(provider: Provider, externalId: string) {
    return (await this.identity(provider, externalId).get()).data()?.['userId'] as string | undefined;
  }
  async create(user: UserRecord) {
    const ref = this.users.doc(user.id);
    return this.db.runTransaction(async (tx) => {
      const existing = await tx.get(ref);
      if (existing.exists) return existing.data() as UserRecord;
      tx.create(ref, user);
      return user;
    });
  }
  async update(id: string, changes: UserChanges) {
    await this.users.doc(id).update({ ...changes });
  }
  async link(id: string, provider: Provider, externalId: string) {
    const identity = this.identity(provider, externalId);
    const ref = this.users.doc(id);
    return this.db.runTransaction(async (tx) => {
      const [owner, user] = await tx.getAll(identity, ref);
      if (owner!.exists && owner!.data()!['userId'] !== id) return false;
      const previous = (user!.data() as UserRecord | undefined)?.links[provider];
      if (previous && previous !== externalId) tx.delete(this.identity(provider, previous));
      tx.set(identity, { userId: id });
      tx.update(ref, { [`links.${provider}`]: externalId });
      return true;
    });
  }
  async unlink(id: string, provider: Provider) {
    const ref = this.users.doc(id);
    await this.db.runTransaction(async (tx) => {
      const externalId = ((await tx.get(ref)).data() as UserRecord | undefined)?.links[provider];
      if (!externalId) return;
      tx.delete(this.identity(provider, externalId));
      tx.update(ref, { [`links.${provider}`]: FieldValue.delete() });
    });
  }
  async photo(id: string) {
    return (await this.photos.doc(id).get()).data()?.['jpeg'] as Buffer | undefined;
  }
  async setPhoto(id: string, data: Buffer | null) {
    if (data) await this.photos.doc(id).set({ jpeg: data });
    else await this.photos.doc(id).delete();
  }
  async delete(id: string) {
    const user = await this.get(id);
    const batch = this.db.batch();
    for (const [provider, externalId] of Object.entries(user?.links ?? {})) {
      batch.delete(this.identity(provider as Provider, externalId));
    }
    batch.delete(this.photos.doc(id));
    batch.delete(this.users.doc(id));
    await batch.commit();
  }
}

export class FirebaseAuth implements AuthGateway {
  private readonly auth = getAuth(app());
  constructor(private readonly webApiKey: string, private readonly requestUri: string) {}

  async createUser(displayName: string) {
    return (await this.auth.createUser({ displayName })).uid;
  }

  async signInWithGoogle(idToken: string, linkTo?: string) {
    const result = await this.identityToolkit('signInWithIdp', {
      postBody: new URLSearchParams({ id_token: idToken, providerId: 'google.com' }).toString(),
      requestUri: this.requestUri,
      returnSecureToken: true,
      ...(linkTo && { idToken: await this.idTokenFor(linkTo) }),
    });
    if (result.error?.message?.startsWith('FEDERATED_USER_ID_ALREADY_LINKED')) return 'already-linked';
    if (!result.localId) throw new Error(`signInWithIdp: ${result.error?.message ?? 'fără cont'}`);
    return result.localId;
  }

  async unlinkGoogle(id: string) {
    await this.auth.updateUser(id, { providersToUnlink: ['google.com'] });
  }

  async createSession(id: string) {
    return this.auth.createSessionCookie(await this.idTokenFor(id), { expiresIn: SESSION_MS });
  }

  async verifySession(cookie: string) {
    try {
      return (await this.auth.verifySessionCookie(cookie, true)).uid;
    } catch (error) {
      if (SIGNED_OUT.has((error as { code?: string }).code ?? '')) return undefined;
      throw error;
    }
  }

  async endSessions(id: string) {
    await this.auth.revokeRefreshTokens(id);
  }

  async deleteUser(id: string) {
    await this.auth.deleteUser(id);
  }

  private async idTokenFor(id: string): Promise<string> {
    const token = await this.auth.createCustomToken(id);
    const result = await this.identityToolkit('signInWithCustomToken', { token, returnSecureToken: true });
    if (!result.idToken) throw new Error(`signInWithCustomToken: ${result.error?.message}`);
    return result.idToken;
  }

  private async identityToolkit(method: string, body: object) {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${this.webApiKey}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    );
    return (await response.json()) as {
      localId?: string;
      idToken?: string;
      error?: { message?: string };
    };
  }
}
