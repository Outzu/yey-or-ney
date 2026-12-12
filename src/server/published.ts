import { SALES } from '@/data/sales';
import type { Site } from '@/domain/live';
import type { Sale } from '@/domain/sales';
import type { Artist, EventRecord } from '@/domain/types';
import { accounts } from './accounts';
import { firestore } from './accounts/firebase';
import { env } from './env';

/** Un eveniment publicat de un organizator dintr-o ciornă, cu biletele lui. */
export interface PublishedRecord {
  slug: string;
  /** Contul organizatorului sau, la contul demo, vizitatorul („demo:…”). */
  ownerId: string;
  draftId: string;
  event: EventRecord;
  sale?: Sale;
  site?: Site;
  publishedAt: string;
  /** Participanții adăugați de mână de organizator; intră în catalog cât e evenimentul publicat. */
  artists?: Artist[];
  /** Adresa imaginii încărcate de organizator, dacă are una. */
  photo?: string;
}

interface PublishedStore {
  photo(draftId: string): Promise<Buffer | undefined>;
  setPhoto(draftId: string, data: Buffer | null): Promise<void>;
  all(): Promise<PublishedRecord[]>;
  add(record: PublishedRecord): Promise<void>;
  remove(slug: string): Promise<void>;
}

class MemoryPublishedStore implements PublishedStore {
  private readonly records = new Map<string, PublishedRecord>();
  private readonly photos = new Map<string, Buffer>();
  async photo(draftId: string) { return this.photos.get(draftId); }
  async setPhoto(draftId: string, data: Buffer | null) { if (data) this.photos.set(draftId, data); else this.photos.delete(draftId); }
  async all() { return [...this.records.values()].map((record) => structuredClone(record)); }
  async add(record: PublishedRecord) { this.records.set(record.slug, structuredClone(record)); }
  async remove(slug: string) { this.records.delete(slug); }
}

class FirestorePublishedStore implements PublishedStore {
  private readonly events = firestore().collection('publishedEvents');
  private readonly photos = firestore().collection('organizerDraftPhotos');
  async photo(draftId: string) { return (await this.photos.doc(draftId).get()).data()?.['data'] as Buffer | undefined; }
  async setPhoto(draftId: string, data: Buffer | null) {
    if (data) await this.photos.doc(draftId).set({ data });
    else await this.photos.doc(draftId).delete();
  }
  async all() { return (await this.events.limit(500).get()).docs.map((doc) => doc.data() as PublishedRecord); }
  async add(record: PublishedRecord) { await this.events.doc(record.slug).create(record); }
  async remove(slug: string) { await this.events.doc(slug).delete(); }
}

/** Cât ține lista citită din bază, până o recitim: alt server poate publica între timp. */
const FRESH_MS = 15_000;

// API-ul și randarea au copii separate ale modulului, dar trebuie să vadă aceleași evenimente.
const shared = globalThis as { yeyPublished?: { store: PublishedStore; records: Map<string, PublishedRecord>; readAt: number; reading?: Promise<void> } };

function state() {
  shared.yeyPublished ??= {
    // Fără Firebase (teste, rulare doar cu fanii demo), evenimentele publicate trăiesc în memorie.
    store: accounts() && !env.localAccounts ? new FirestorePublishedStore() : new MemoryPublishedStore(),
    records: new Map(), readAt: 0,
  };
  return shared.yeyPublished;
}

/** Recitește lista dacă s-a învechit. O citire eșuată lasă lista veche: catalogul nostru merge și fără ea. */
export async function freshPublished(now = Date.now()): Promise<void> {
  const s = state();
  if (now - s.readAt < FRESH_MS) return;
  s.reading ??= s.store.all()
    .then((records) => { s.records = new Map(records.map((record) => [record.slug, record])); })
    .catch((error: unknown) => console.error('Evenimentele publicate nu au putut fi citite', error))
    .finally(() => { s.readAt = Date.now(); s.reading = undefined; });
  await s.reading;
}

export const publishedRecords = (): PublishedRecord[] => [...state().records.values()];
export const publishedRecord = (slug: string): PublishedRecord | undefined => state().records.get(slug);

export async function addPublished(record: PublishedRecord): Promise<void> {
  await state().store.add(record);
  state().records.set(record.slug, record);
}

export async function removePublished(slug: string): Promise<void> {
  await state().store.remove(slug);
  state().records.delete(slug);
}

/** Imaginea unei ciorne; rămâne și după publicare, ca imagine a evenimentului. */
export const draftPhoto = (draftId: string) => state().store.photo(draftId);
export const setDraftPhoto = (draftId: string, data: Buffer | null) => state().store.setPhoto(draftId, data);
export const draftPhotoUrl = (draftId: string, version: string) => `/api/organizer/draft-photos/${draftId}?v=${version}`;

/** Biletele unui eveniment: din catalogul nostru sau ale unuia publicat. */
export const saleFor = (slug: string): Sale | undefined =>
  Object.hasOwn(SALES, slug) ? SALES[slug] : publishedRecord(slug)?.sale;
export const onSale = (slug: string) => !!saleFor(slug);
export const allSales = (): [string, Sale][] => [
  ...Object.entries(SALES),
  ...publishedRecords().flatMap((record) => (record.sale ? [[record.slug, record.sale] as [string, Sale]] : [])),
];
