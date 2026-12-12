import type { FanPrefs } from '@/domain/taste';

export const PROVIDERS = ['google', 'spotify'] as const;
export type Provider = (typeof PROVIDERS)[number];

export interface UserRecord {
  id: string;
  handle: string;
  displayName: string;
  city?: string;
  /** Versiunea fotografiei; lipsește sau e gol când nu are una. */
  photo?: string;
  taste: Record<string, number>;
  /** Răspunsurile din chestionar în afara artiștilor: genuri, felul serii, drum, buget. */
  prefs?: FanPrefs;
  /** Evenimentele la care a participat; se completează din bilete (Pasul 6). */
  attended: string[];
  isPublic: boolean;
  showArtists: boolean;
  showEvents: boolean;
  /** Identificatorul contului la fiecare serviciu conectat. */
  links: Partial<Record<Provider, string>>;
  createdAt: string;
}

export type UserChanges = Partial<
  Pick<UserRecord, 'displayName' | 'city' | 'photo' | 'taste' | 'prefs' | 'isPublic' | 'showArtists' | 'showEvents'>
>;

/** Datele utilizatorilor. Firestore în realitate, memorie în teste. */
export interface UserStore {
  get(id: string): Promise<UserRecord | undefined>;
  byHandle(handle: string): Promise<UserRecord | undefined>;
  byLink(provider: Provider, externalId: string): Promise<string | undefined>;
  /** Nu suprascrie un cont existent. */
  create(user: UserRecord): Promise<UserRecord>;
  update(id: string, changes: UserChanges): Promise<void>;
  /** Întoarce false dacă identitatea aparține deja altui cont. */
  link(id: string, provider: Provider, externalId: string): Promise<boolean>;
  unlink(id: string, provider: Provider): Promise<void>;
  /** JPEG mic, ținut separat ca să nu fie citit la fiecare cerere. */
  photo(id: string): Promise<Buffer | undefined>;
  setPhoto(id: string, data: Buffer | null): Promise<void>;
  delete(id: string): Promise<void>;
}

/** Firebase Auth văzut de server. Browserul primește doar un cookie de sesiune httpOnly. */
export interface AuthGateway {
  createUser(displayName: string): Promise<string>;
  /** Intră cu Google sau, dacă primește linkTo, leagă Google de acel cont. */
  signInWithGoogle(idToken: string, linkTo?: string): Promise<string | 'already-linked'>;
  unlinkGoogle(id: string): Promise<void>;
  createSession(id: string): Promise<string>;
  verifySession(cookie: string): Promise<string | undefined>;
  endSessions(id: string): Promise<void>;
  deleteUser(id: string): Promise<void>;
}
