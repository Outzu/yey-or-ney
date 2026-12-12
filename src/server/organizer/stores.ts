import { createHash } from 'node:crypto';
import type { DraftContent } from '@/domain/organizer';
import { firestore } from '../accounts/firebase';

export interface OrganizerRecord {
  userId: string;
  email: string;
  /** Hash scrypt cu sare proprie. Gol la contul demo, a cărui parolă e publică. */
  password: string;
  demo: boolean;
  createdAt: string;
}

export interface DraftRecord {
  id: string;
  /** Contul organizatorului sau, la contul demo, vizitatorul („demo:…”). */
  ownerId: string;
  content: DraftContent;
  updatedAt: string;
}

/** Ciornele vizitatorilor contului demo au toate acest început de proprietar. */
export const DEMO_OWNER = 'demo:';

/** Organizatorii și ciornele lor. Firestore în realitate, memorie local și în teste. */
export interface OrganizerStore {
  byEmail(email: string): Promise<OrganizerRecord | undefined>;
  byUser(userId: string): Promise<OrganizerRecord | undefined>;
  /** Întoarce false dacă adresa are deja cont. */
  create(record: OrganizerRecord): Promise<boolean>;
  setPassword(email: string, password: string): Promise<void>;
  drafts(ownerId: string): Promise<DraftRecord[]>;
  draft(id: string): Promise<DraftRecord | undefined>;
  /**
   * Adaugă o ciornă fără să treacă de `max` pe proprietar, oricâte cereri ar veni deodată.
   * La limită întoarce false sau, cu `evict`, șterge întâi cele mai vechi.
   */
  addDraft(draft: DraftRecord, max: number, evict: boolean): Promise<boolean>;
  /** Înlocuiește (sau, cu null, șterge) ciorna, doar dacă încă există și e a acestui proprietar. */
  changeDraft(id: string, ownerId: string, next: DraftRecord | null): Promise<boolean>;
  /** Șterge ciornele vizitatorilor demo neatinse de la `before`. */
  expireDemoDrafts(before: string): Promise<void>;
  /** Șterge contul de organizator și toate ciornele lui. */
  forget(userId: string): Promise<void>;
}

const oldestFirst = (a: DraftRecord, b: DraftRecord) => a.updatedAt.localeCompare(b.updatedAt);

export class MemoryOrganizerStore implements OrganizerStore {
  private readonly organizers = new Map<string, OrganizerRecord>();
  private readonly saved = new Map<string, DraftRecord>();

  async byEmail(email: string) {
    return structuredClone(this.organizers.get(email));
  }
  async byUser(userId: string) {
    return structuredClone([...this.organizers.values()].find((one) => one.userId === userId));
  }
  async create(record: OrganizerRecord) {
    if (this.organizers.has(record.email)) return false;
    this.organizers.set(record.email, structuredClone(record));
    return true;
  }
  async setPassword(email: string, password: string) {
    const record = this.organizers.get(email);
    if (record) record.password = password;
  }
  async drafts(ownerId: string) {
    return [...this.saved.values()].filter((draft) => draft.ownerId === ownerId).map((draft) => structuredClone(draft));
  }
  async draft(id: string) {
    return structuredClone(this.saved.get(id));
  }
  // Fără await între citire și scriere: în memorie, asta e toată tranzacția.
  async addDraft(draft: DraftRecord, max: number, evict: boolean) {
    const owned = [...this.saved.values()].filter((one) => one.ownerId === draft.ownerId).sort(oldestFirst);
    const extra = owned.length - max + 1;
    if (extra > 0 && !evict) return false;
    for (const old of owned.slice(0, Math.max(0, extra))) this.saved.delete(old.id);
    this.saved.set(draft.id, structuredClone(draft));
    return true;
  }
  async changeDraft(id: string, ownerId: string, next: DraftRecord | null) {
    if (this.saved.get(id)?.ownerId !== ownerId) return false;
    if (next) this.saved.set(id, structuredClone(next));
    else this.saved.delete(id);
    return true;
  }
  async expireDemoDrafts(before: string) {
    for (const [id, draft] of this.saved) {
      if (draft.ownerId.startsWith(DEMO_OWNER) && draft.updatedAt < before) this.saved.delete(id);
    }
  }
  async forget(userId: string) {
    for (const [email, one] of this.organizers) if (one.userId === userId) this.organizers.delete(email);
    for (const [id, draft] of this.saved) if (draft.ownerId === userId) this.saved.delete(id);
  }
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

export class FirestoreOrganizerStore implements OrganizerStore {
  private readonly db = firestore();
  private readonly organizers = this.db.collection('organizers');
  private readonly saved = this.db.collection('organizerDrafts');
  /** Câte un document pe proprietar: toate adăugările lui trec prin el, deci se fac pe rând. */
  private readonly owners = this.db.collection('organizerDraftOwners');

  // Id-ul vine din adresă, deci două conturi cu aceeași adresă nu pot exista nici la cereri simultane.
  private ref(email: string) {
    return this.organizers.doc(sha(email));
  }

  async byEmail(email: string) {
    return (await this.ref(email).get()).data() as OrganizerRecord | undefined;
  }
  async byUser(userId: string) {
    const found = await this.organizers.where('userId', '==', userId).limit(1).get();
    return found.docs[0]?.data() as OrganizerRecord | undefined;
  }
  async create(record: OrganizerRecord) {
    const ref = this.ref(record.email);
    return this.db.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.create(ref, record);
      return true;
    });
  }
  async setPassword(email: string, password: string) {
    await this.ref(email).update({ password });
  }
  async drafts(ownerId: string) {
    return (await this.saved.where('ownerId', '==', ownerId).get()).docs.map((doc) => doc.data() as DraftRecord);
  }
  async draft(id: string) {
    return (await this.saved.doc(id).get()).data() as DraftRecord | undefined;
  }
  async addDraft(draft: DraftRecord, max: number, evict: boolean) {
    const owner = this.owners.doc(sha(draft.ownerId));
    return this.db.runTransaction(async (tx) => {
      await tx.get(owner);
      const owned = (await tx.get(this.saved.where('ownerId', '==', draft.ownerId))).docs;
      const extra = owned.length - max + 1;
      if (extra > 0 && !evict) return false;
      const byAge = owned.sort((a, b) => oldestFirst(a.data() as DraftRecord, b.data() as DraftRecord));
      for (const old of byAge.slice(0, Math.max(0, extra))) tx.delete(old.ref);
      tx.set(owner, { ownerId: draft.ownerId, updatedAt: draft.updatedAt });
      tx.set(this.saved.doc(draft.id), draft);
      return true;
    });
  }
  async changeDraft(id: string, ownerId: string, next: DraftRecord | null) {
    const ref = this.saved.doc(id);
    return this.db.runTransaction(async (tx) => {
      if (((await tx.get(ref)).data() as DraftRecord | undefined)?.ownerId !== ownerId) return false;
      if (next) tx.set(ref, next);
      else tx.delete(ref);
      return true;
    });
  }
  async expireDemoDrafts(before: string) {
    // Toate id-urile „demo:…” stau între aceste două valori; data se verifică aici, ca să nu ceară un index compus.
    const range = [DEMO_OWNER, DEMO_OWNER.replace(/.$/, (last) => String.fromCodePoint(last.codePointAt(0)! + 1))] as const;
    const found = await Promise.all([this.saved, this.owners].map((collection) =>
      collection.where('ownerId', '>=', range[0]).where('ownerId', '<', range[1]).limit(500).get()));
    const old = found.flatMap(({ docs }) => docs).filter((doc) => (doc.data() as { updatedAt: string }).updatedAt < before);
    await Promise.all(old.map((doc) => doc.ref.delete()));
  }
  async forget(userId: string) {
    const found = await Promise.all([
      this.organizers.where('userId', '==', userId).get(),
      this.saved.where('ownerId', '==', userId).get(),
    ]);
    await Promise.all([
      ...found.flatMap(({ docs }) => docs.map((doc) => doc.ref.delete())),
      this.owners.doc(sha(userId)).delete(),
    ]);
  }
}
