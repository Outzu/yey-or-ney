import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { FAN_SEGMENTS } from '@/data/fan-segments';
import { INFLUENCER_GROUPS } from '@/data/influencer-groups';
import { audienceFor, type Community } from '@/domain/audience';
import { insightsFor } from '@/domain/insights';
import { slugOf, toPublished, type PublishError } from '@/domain/publish';
import type { FeedData, Locale, SalesReport } from '@/domain/api';
import {
  DEMO_ORGANIZER, isDemoEmail, toProgram, wallClock,
  type AiError, type AudienceData, InsightsData, type BuildData, type DraftContent, type DraftData, type EventSummary, type FinishedData,
  type OptimizedData, type OrganizerData, type ProgramData,
} from '@/domain/organizer';
import { withDemoSales } from '@/domain/demo-sales';
import { checkProposal, clashes, clashScore, optimizeProgram, type ProgramSet } from '@/domain/program';
import type { EventRecord } from '@/domain/types';
import type { Accounts } from '../accounts/service';
import type { UserRecord } from '../accounts/types';
import { dayOf, getArtists, hasEnded, listAllEvents } from '../catalog';
import type { Ai, AiRequest } from './gemini';
import { eventPhoto } from '../photos';
import {
  addPublished, draftPhotoUrl, onSale as isOnSale, publishedRecord, publishedRecords, removePublished, setDraftPhoto,
} from '../published';
import { Busy, Limiter } from './limiter';
import { hashPassword, verifyPassword } from './passwords';
import { readPlan, readProposal, scrub, sentence } from './plans';
import { buildPrompt, optimizePrompt, summaryPrompt, type Opinion } from './prompts';
import { DEMO_OWNER, type OrganizerRecord, type OrganizerStore } from './stores';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Ciornele vizitatorilor contului demo se șterg după atâta timp fără nicio schimbare. */
const DEMO_DRAFT_MS = 7 * DAY;

/**
 * Organizatorul, așa cum lucrează într-o cerere. La contul demo, folosit de oricine, ciornele sunt ale
 * vizitatorului (un cod dintr-un cookie), iar limitele se numără pe adresa lui, nu pe contul comun.
 */
/** Publicul pe care îl citesc uneltele: comunitățile demonstrative și segmentele fanilor simulați. */
const communities = (): Community[] => [
  ...INFLUENCER_GROUPS.map((group) => ({
    id: group.id, name: group.name, members: group.simulatedMembers, taste: group.taste, cities: group.cities,
  })),
  ...FAN_SEGMENTS,
];

export interface Desk extends OrganizerRecord {
  ownerId: string;
  address: string;
}

/** Parolele se verifică pe rând; când coada e plină, răspunsul e același ca la prea multe încercări. */
const unlessBusy = <T>(work: Promise<T>): Promise<T | 'limit'> =>
  work.catch((error: unknown) => {
    if (error instanceof Busy) return 'limit' as const;
    throw error;
  });
export const MAX_DRAFTS = 20;
/** Câte evenimente poate avea publicate un organizator; la contul demo, pe vizitator și pe toți vizitatorii. */
export const MAX_PUBLISHED = 20;
export const MAX_DEMO_PUBLISHED = 2;
export const MAX_DEMO_PUBLISHED_ALL = 30;
/** Numele unui participant adăugat de mână în ciornă; fără el, id-ul. */
const custom = (draft: Pick<DraftContent, 'performers'> | undefined, id: string) => draft?.performers?.find((one) => one.id === id)?.name ?? id;

const DRAFT_ID = /^[a-f0-9]{24}$/;
/** Câte păreri din feed pleacă spre Gemini la un rezumat. */
const MAX_OPINIONS = 80;

/** Ce citesc uneltele din restul aplicației. */
export interface Sources {
  feed(slug: string): Promise<FeedData>;
  reports(slugs: string[]): Promise<SalesReport[]>;
}

const sha = (text: string) => createHash('sha256').update(text).digest();
const byStart = (a: ProgramSet, b: ProgramSet) => a.start.localeCompare(b.start);

export class Organizers {
  // Autentificare. Limita strictă e pe pereche: altfel oricine ar putea bloca un cont străin greșind parola de zece ori.
  private readonly perPair: Limiter;
  private readonly perEmail: Limiter;
  private readonly perAddress: Limiter;
  private readonly signUps: Limiter;
  private readonly passwordChanges: Limiter;
  // Gemini: conturile adevărate și contul demo au rezerve separate, ca vizitatorii să nu o consume pe a celorlalți.
  private readonly aiPerAccount: Limiter;
  private readonly aiPerDay: Limiter;
  private readonly aiDemoPerAddress: Limiter;
  private readonly aiDemoPerDay: Limiter;
  private readonly optimizations: Limiter;
  private readonly writesPerAccount: Limiter;
  private readonly writesPerAddress: Limiter;
  private readonly demoWrites: Limiter;
  private seeding: Promise<string> | undefined;
  private expiredAt = 0;

  constructor(
    private readonly accounts: Accounts,
    private readonly store: OrganizerStore,
    private readonly ai: Ai,
    private readonly sources: Sources,
    private readonly now: () => number = Date.now,
    /** Înlocuibile în teste: un calcul scrypt ține o zecime de secundă. */
    private readonly passwords = { hash: hashPassword, verify: verifyPassword },
  ) {
    this.perPair = new Limiter(10, 15 * MINUTE, now);
    this.perEmail = new Limiter(100, 15 * MINUTE, now);
    this.perAddress = new Limiter(60, 15 * MINUTE, now);
    this.signUps = new Limiter(10, 60 * MINUTE, now);
    this.passwordChanges = new Limiter(10, 15 * MINUTE, now);
    this.aiPerAccount = new Limiter(20, 60 * MINUTE, now);
    this.aiPerDay = new Limiter(300, DAY, now);
    this.aiDemoPerAddress = new Limiter(10, 60 * MINUTE, now);
    this.aiDemoPerDay = new Limiter(60, DAY, now);
    this.optimizations = new Limiter(30, 15 * MINUTE, now);
    this.writesPerAccount = new Limiter(60, 15 * MINUTE, now);
    this.writesPerAddress = new Limiter(120, 15 * MINUTE, now);
    this.demoWrites = new Limiter(30, 15 * MINUTE, now);
  }

  // Conturi

  async signUp(
    name: string, email: string, password: string, address: string,
  ): Promise<{ userId: string } | 'taken' | 'limit'> {
    if (!this.signUps.allow(address)) return 'limit';
    if (isDemoEmail(email) || (await this.store.byEmail(email))) return 'taken';
    const hash = await unlessBusy(this.passwords.hash(password));
    if (hash === 'limit') return 'limit';
    return (await this.register(name, email, hash, false)) ?? 'taken';
  }

  /** undefined acoperă și adresa necunoscută, și parola greșită: cine încearcă nu află care dintre ele. */
  async signIn(email: string, password: string, address: string): Promise<{ userId: string } | 'limit' | undefined> {
    if (!this.perAddress.allow(address)) return 'limit';
    // Parola demo e publică; o limită pe adresa ei ar lăsa pe oricine să o blocheze pentru toți.
    if (email === DEMO_ORGANIZER.email) {
      return timingSafeEqual(sha(password), sha(DEMO_ORGANIZER.password)) ? { userId: await this.demo() } : undefined;
    }
    const pair = `${email} ${address}`;
    // Plafonul pe adresa de e-mail e larg: oprește un atac venit din multe locuri, fără să poată fi atins din greșeală.
    if (!this.perPair.allow(pair) || !this.perEmail.allow(email)) return 'limit';
    const record = await this.store.byEmail(email);
    const right = await unlessBusy(this.passwords.verify(password, record?.password));
    if (right === 'limit') return 'limit';
    if (!right) return undefined;
    this.perPair.reset(pair);
    return { userId: record!.userId };
  }

  /** Numărătoare proprie, pe cont: cine greșește parola la autentificare nu îl poate bloca pe cel deja intrat. */
  async changePassword(organizer: OrganizerRecord, current: string, next: string): Promise<'ok' | 'wrong' | 'limit' | 'demo'> {
    if (organizer.demo) return 'demo';
    if (!this.passwordChanges.allow(organizer.userId)) return 'limit';
    const right = await unlessBusy(this.passwords.verify(current, organizer.password));
    if (right === 'limit') return 'limit';
    if (!right) return 'wrong';
    const hash = await unlessBusy(this.passwords.hash(next));
    if (hash === 'limit') return 'limit';
    await this.store.setPassword(organizer.email, hash);
    this.passwordChanges.reset(organizer.userId);
    // Cine știa parola veche iese de peste tot; ruta deschide apoi o sesiune nouă aici.
    await this.accounts.endSessions(organizer.userId);
    return 'ok';
  }

  async of(user: UserRecord | undefined): Promise<OrganizerRecord | undefined> {
    return user && this.store.byUser(user.id);
  }

  forget(userId: string) {
    return this.store.forget(userId);
  }

  /** `visitor` e codul din cookie-ul vizitatorului; contează doar la contul demo. */
  at(organizer: OrganizerRecord, visitor: string | undefined, address: string): Desk {
    return { ...organizer, ownerId: organizer.demo ? `${DEMO_OWNER}${visitor ?? ''}` : organizer.userId, address };
  }

  /** Scrierile de ciorne, numărate pe cont și pe adresă. */
  allowWrite(desk: Desk): boolean {
    return (desk.demo ? this.demoWrites.allow(desk.address) : this.writesPerAccount.allow(desk.userId))
      && this.writesPerAddress.allow(desk.address);
  }

  /** Optimizarea ține firul serverului ocupat câteva sute de milisecunde, deci are și ea o limită. */
  allowOptimize(desk: Desk): boolean {
    return this.optimizations.allow(desk.demo ? `demo ${desk.address}` : desk.userId);
  }

  private async register(name: string, email: string, password: string, demo: boolean) {
    // Contul de bază e unul obișnuit, fără serviciu conectat; parola o verificăm noi, nu Firebase.
    const userId = await this.accounts.signInLocally(name);
    const created = await this.store.create({
      userId, email, password, demo, createdAt: new Date(this.now()).toISOString(),
    });
    if (created) return { userId };
    // Altă cerere a luat adresa între timp: contul abia făcut nu rămâne orfan.
    const [orphan] = await this.accounts.byIds([userId]);
    if (orphan) await this.accounts.delete(orphan);
    return undefined;
  }

  /** Contul demo se creează la prima folosire și rămâne unul singur, oricâți ar intra deodată. */
  private demo(): Promise<string> {
    this.seeding ??= this.seed().finally(() => (this.seeding = undefined));
    return this.seeding;
  }

  private async seed(): Promise<string> {
    const { name, email, oldEmails } = DEMO_ORGANIZER;
    // Contul demo de pe o adresă veche dispare cu tot cu ciorne; un cont obișnuit de acolo nu e al nostru.
    for (const old of oldEmails) {
      const stale = await this.store.byEmail(old);
      if (!stale?.demo) continue;
      const [user] = await this.accounts.byIds([stale.userId]);
      await this.store.forget(stale.userId);
      if (user) await this.accounts.delete(user);
    }
    const existing = await this.store.byEmail(email);
    if (existing) {
      if ((await this.accounts.byIds([existing.userId])).length) return existing.userId;
      await this.store.forget(existing.userId);
    }
    return (await this.register(name, email, '', true))?.userId ?? (await this.store.byEmail(email))!.userId;
  }

  // Panoul

  /** Un organizator obișnuit nu are încă evenimente publicate; cel demo le are pe cele inventate și pe toate cu bilete demo. */
  private async events(organizer: Desk): Promise<EventRecord[]> {
    const all = await listAllEvents();
    const own = (event: EventRecord) => publishedRecord(event.slug)?.ownerId === organizer.ownerId;
    // Evenimentele publicate de alți organizatori (sau de alți vizitatori ai contului demo) nu sunt ale lui.
    return all.filter((event) => (event.published ? own(event) : organizer.demo && (event.fictional || isOnSale(event.slug))));
  }

  // Publicarea

  /**
   * Ciorna devine eveniment public, cu bilete demo. O ciornă se publică o singură dată. Contul demo e al oricui,
   * deci are limite strânse: câteva pe vizitator și un plafon pe toți vizitatorii la un loc.
   */
  async publish(desk: Desk, id: string): Promise<{ slug: string } | PublishError | 'missing' | 'already' | 'limit'> {
    const draft = await this.draft(desk, id);
    if (!draft || desk.ownerId === DEMO_OWNER) return 'missing';
    await listAllEvents();
    const records = publishedRecords();
    if (records.some((record) => record.draftId === id)) return 'already';
    const mine = records.filter((record) => record.ownerId === desk.ownerId).length;
    const demo = records.filter((record) => record.ownerId.startsWith(DEMO_OWNER)).length;
    if (mine >= (desk.demo ? MAX_DEMO_PUBLISHED : MAX_PUBLISHED) || (desk.demo && demo >= MAX_DEMO_PUBLISHED_ALL)) return 'limit';
    const slug = slugOf(draft.title, id.slice(0, 6));
    const made = toPublished(draft, slug, dayOf(new Date(this.now())));
    if (typeof made === 'string') return made;
    await addPublished({
      slug, ownerId: desk.ownerId, draftId: id, ...made, publishedAt: new Date(this.now()).toISOString(),
      ...(draft.photo && { photo: draftPhotoUrl(id, draft.photo) }),
    });
    return { slug };
  }

  /** Retragerea e posibilă doar cât timp nimeni nu are bilet sau loc rezervat: altfel comenzile ar rămâne fără eveniment. */
  async unpublish(desk: Desk, slug: string): Promise<'ok' | 'missing' | 'sold'> {
    await listAllEvents();
    if (publishedRecord(slug)?.ownerId !== desk.ownerId) return 'missing';
    const [report] = await this.sources.reports([slug]);
    if (report?.types.some((type) => type.sold > 0 || type.held > 0) || report?.orders) return 'sold';
    await removePublished(slug);
    return 'ok';
  }

  async panel(organizer: Desk, user: UserRecord): Promise<OrganizerData> {
    const [events, drafts] = await Promise.all([this.events(organizer), this.store.drafts(organizer.ownerId)]);
    const reports = new Map((await this.reports(organizer, events)).map((r) => [r.event.slug, r]));
    const slugs = new Map(publishedRecords().map((record) => [record.draftId, record.slug]));
    const sum = (report: SalesReport, pick: (type: SalesReport['types'][number]) => number) =>
      report.types.reduce((total, type) => total + pick(type), 0);
    return {
      name: user.displayName,
      email: organizer.email,
      demo: organizer.demo,
      events: events
        .sort((a, b) =>
          // În contul demo, evenimentele inventate stau primele: ele au program și vânzări de arătat.
          Number(this.ended(a)) - Number(this.ended(b)) || Number(b.fictional) - Number(a.fictional) || a.startDate.localeCompare(b.startDate))
        .map((event) => {
          const report = reports.get(event.slug);
          return {
            slug: event.slug, title: event.title, city: event.city, startDate: event.startDate, endDate: event.endDate,
            photo: eventPhoto(event.slug)?.src ?? null,
            ended: this.ended(event), hasProgram: event.sets.length > 1, real: !event.fictional && !event.published, published: !!event.published,
            sales: report
              ? {
                  sold: sum(report, (t) => t.sold), held: sum(report, (t) => t.held), capacity: sum(report, (t) => t.capacity),
                  gross: report.gross, discount: report.discount, net: report.net, orders: report.orders,
                  from: Math.min(...report.types.map((t) => t.price)),
                }
              : null,
          };
        }),
      drafts: drafts
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(({ id, content }) => ({
          id, title: content.title, city: content.city, venue: content.venue, startDate: content.startDate, sets: content.sets.length,
          price: content.tickets?.length ? Math.min(...content.tickets.map((ticket) => ticket.price)) : content.price,
          ...(content.photo && { photo: draftPhotoUrl(id, content.photo) }),
          ...(slugs.has(id) && { published: slugs.get(id)! }),
        })),
    };
  }

  async sales(organizer: Desk): Promise<SalesReport[]> {
    return this.reports(organizer, await this.events(organizer));
  }

  /** Contul demo vede și vânzări inventate, dar numai la evenimentele inventate: la cele reale nu punem cifre. */
  private async reports(organizer: OrganizerRecord, events: readonly EventRecord[]): Promise<SalesReport[]> {
    const reports = await this.sources.reports(events.map((event) => event.slug));
    if (!organizer.demo) return reports;
    const invented = new Set(events.filter((event) => event.fictional).map((event) => event.slug));
    const today = dayOf(new Date(this.now()));
    return reports.map((report) => (invented.has(report.event.slug) ? withDemoSales(report, today) : report));
  }

  private ended(event: EventRecord) {
    return hasEnded(event, new Date(this.now()));
  }

  // Ciorne

  async draft(desk: Desk, id: string): Promise<DraftData | undefined> {
    if (!DRAFT_ID.test(id)) return undefined;
    const draft = await this.store.draft(id);
    return draft?.ownerId === desk.ownerId ? { id, ...draft.content } : undefined;
  }

  async createDraft(desk: Desk, content: DraftContent): Promise<{ id: string } | 'too-many'> {
    // Fără cod de vizitator, ciorna demo n-ar fi a nimănui.
    if (desk.ownerId === DEMO_OWNER) return 'too-many';
    if (desk.demo && this.now() - this.expiredAt > 60 * MINUTE) {
      this.expiredAt = this.now();
      await this.store.expireDemoDrafts(new Date(this.now() - DEMO_DRAFT_MS).toISOString());
    }
    const id = randomBytes(12).toString('hex');
    // La contul demo, cea mai veche ciornă a vizitatorului face loc.
    return (await this.store.addDraft(this.record(desk, id, content), MAX_DRAFTS, desk.demo)) ? { id } : 'too-many';
  }

  async updateDraft(desk: Desk, id: string, content: DraftContent): Promise<boolean> {
    return DRAFT_ID.test(id) && this.store.changeDraft(id, desk.ownerId, this.record(desk, id, content));
  }

  async deleteDraft(desk: Desk, id: string): Promise<boolean> {
    if (!DRAFT_ID.test(id) || !(await this.store.changeDraft(id, desk.ownerId, null))) return false;
    // Imaginea unei ciorne publicate e acum a evenimentului, deci rămâne.
    if (!publishedRecords().some((record) => record.draftId === id)) await setDraftPhoto(id, null);
    return true;
  }

  /** Pune (sau, cu null, scoate) imaginea ciornei și întoarce versiunea ei, care intră în adresa imaginii. */
  async setDraftPhoto(desk: Desk, id: string, data: Buffer | null): Promise<{ photo: string | null } | undefined> {
    const draft = await this.draft(desk, id);
    if (!draft) return undefined;
    const content: DraftContent & { id?: string } = { ...draft };
    delete content.id;
    delete content.photo;
    const version = data ? createHash('sha256').update(data).digest('hex').slice(0, 8) : null;
    await setDraftPhoto(id, data);
    if (!(await this.store.changeDraft(id, desk.ownerId, this.record(desk, id, { ...content, ...(version && { photo: version }) })))) return undefined;
    return { photo: version };
  }

  private record(desk: Desk, id: string, content: DraftContent) {
    return { id, ownerId: desk.ownerId, content, updatedAt: new Date(this.now()).toISOString() };
  }

  // Programul

  async program(organizer: Desk, id: string): Promise<ProgramData | undefined> {
    const draft = await this.draft(organizer, id);
    const event = draft ? undefined : (await this.events(organizer)).find((one) => one.slug === id);
    if (!draft && !event) return undefined;
    const sets = draft ? [...draft.sets].sort(byStart) : toProgram(event!.sets);
    const artists = await getArtists();
    const found = clashes(sets, artists);
    return {
      id, draft: !!draft, real: !!event && !event.fictional && !event.published, title: (draft ?? event)!.title, sets,
      names: Object.fromEntries(sets.map((set) => [set.artistId, artists.get(set.artistId)?.name ?? custom(draft, set.artistId)])),
      started: sets.filter((set) => set.start <= wallClock(this.now())).map((set) => set.id),
      clashes: found, score: clashScore(found),
    };
  }

  /** Publicul potrivit: comunitățile publice (deocamdată cele demo), trecute prin algoritmul de potrivire. */
  /** Analiza unui plan încă nesalvat: aceleași comunități și același algoritm ca „Publicul potrivit”. */
  async insights(content: DraftContent): Promise<InsightsData> {
    const artists = await getArtists();
    const found = insightsFor(
      content,
      communities(),
      artists,
    );
    const name = (id: string) => artists.get(id)?.name ?? custom(content, id);
    const ids = found.suggestions.flatMap((one) => ('artistId' in one ? [one.artistId] : []));
    return {
      ...found,
      audience: { ...found.audience, artists: found.audience.artists.map(({ artistId, reach }) => ({ name: name(artistId), reach })) },
      names: Object.fromEntries(ids.map((id) => [id, name(id)])),
    };
  }

  async audience(organizer: Desk, id: string): Promise<AudienceData | undefined> {
    const draft = await this.draft(organizer, id);
    const event = draft ? undefined : (await this.events(organizer)).find((one) => one.slug === id);
    if (!draft && !event) return undefined;
    const artists = await getArtists();
    const lineup = draft ? draft.sets.map((set) => set.artistId) : event!.lineup.map((entry) => entry.artistId);
    const found = audienceFor(
      lineup,
      communities(),
      artists,
    );
    return {
      ...found, id, draft: !!draft, title: (draft ?? event)!.title, city: (draft ?? event)!.city,
      artists: found.artists.map(({ artistId, reach }) => ({ name: artists.get(artistId)?.name ?? custom(draft, artistId), reach })),
    };
  }

  /**
   * Algoritmul nostru caută primul. Gemini poate propune altceva, dar propunerea lui intră doar dacă trece
   * aceleași verificări și nu are mai multe alegeri grele. Fără Gemini, organizatorul primește varianta algoritmului.
   */
  async optimize(
    organizer: Desk, program: ProgramData, chosen: ReadonlySet<string>, locale: Locale,
  ): Promise<OptimizedData> {
    const artists = await getArtists();
    const now = wallClock(this.now());
    const fixed = new Set([...chosen, ...program.started]);
    const result = (
      sets: ProgramSet[], source: OptimizedData['source'], explanation: string | null, aiError: AiError | null,
    ): OptimizedData => {
      const found = clashes(sets, artists);
      return { sets, clashes: found, score: clashScore(found), source, explanation, aiError };
    };
    if (program.score === 0) return result(program.sets, 'same', null, null);

    // Nimic de mutat: nu are rost să așteptăm și să plătim un răspuns care spune doar atât.
    if (program.sets.filter((set) => !fixed.has(set.id)).length === 0) return result(program.sets, 'same', null, null);

    const found = optimizeProgram(program.sets, fixed, artists, now);
    // Verificarea pe tot programul, încă o dată, aici: nimic nu ajunge la organizator fără ea.
    const candidate = checkProposal(program.sets, found, fixed, now) ? program.sets : found;
    const target = clashScore(clashes(candidate, artists));
    const own = target < program.score ? 'algorithm' : 'same';
    const answer = await this.ask(organizer, optimizePrompt(program.sets, candidate, program.clashes, fixed, artists, locale));
    if ('error' in answer) return result(candidate, own, null, answer.error);

    const proposed = readProposal(program.sets, answer.json['sets']);
    const accepted = proposed && !checkProposal(program.sets, proposed, fixed, now)
      && clashScore(clashes(proposed, artists)) <= target;
    if (!accepted) return result(candidate, own, null, 'failed');
    const moved = proposed.some((set) =>
      !program.sets.some((before) => before.id === set.id && before.start === set.start && before.stage === set.stage));
    return result(proposed.sort(byStart), moved ? 'ai' : 'same', sentence(answer.json['explanation'], 900) ?? null, null);
  }

  // Constructorul

  async build(
    organizer: Desk, message: string, plan: DraftContent | undefined, locale: Locale,
  ): Promise<BuildData | { error: AiError }> {
    // Artiștii inventați apar doar în evenimentele demonstrative.
    const real = new Map([...(await getArtists())].filter(([, artist]) => !artist.fictional));
    const today = dayOf(new Date(this.now()));
    const answer = await this.ask(organizer, buildPrompt(message, plan, [...real.values()], today, locale));
    if ('error' in answer) return answer;
    const draft = readPlan(answer.json, today, (id) => real.has(id), plan);
    const reply = sentence(answer.json['reply'], 1500);
    return draft && reply ? { reply, draft } : { error: 'failed' };
  }

  // Rezumatul

  private async finishedEvent(organizer: Desk, slug: string) {
    const event = (await this.events(organizer)).find((one) => one.slug === slug);
    if (!event || !this.ended(event)) return undefined;
    const [feed, [report]] = await Promise.all([this.sources.feed(slug), this.reports(organizer, [event])]);
    const group = feed.events.find((one) => one.slug === slug);
    const posts = group?.posts ?? [];
    const sum = (pick: (type: SalesReport['types'][number]) => number) =>
      (report?.types ?? []).reduce((total, type) => total + pick(type), 0);
    const data: Omit<FinishedData, 'quotes'> = {
      slug, real: !event.fictional && !event.published, title: event.title, city: event.city, startDate: event.startDate, endDate: event.endDate,
      // Feed-ul numără o singură recenzie de om, cea mai nouă.
      reviews: group?.reviews ?? 0,
      average: group?.average ?? null,
      posts: posts.length,
      demo: posts.filter((post) => post.author.demo).length,
      sales: report
        ? { orders: report.orders, sold: sum((type) => type.sold), capacity: sum((type) => type.capacity), net: report.net }
        : null,
    };
    const opinions = posts.slice(0, MAX_OPINIONS).map(({ stars, text, verified, author }): Opinion => ({
      stars, text: scrub(text), ticket: verified, demo: author.demo,
    }));
    return { data, opinions };
  }

  async finished(organizer: Desk, slug: string): Promise<FinishedData | undefined> {
    const found = await this.finishedEvent(organizer, slug);
    return found && { ...found.data, quotes: found.opinions.slice(0, 6) };
  }

  async summary(
    organizer: Desk, slug: string, locale: Locale,
  ): Promise<EventSummary | { error: AiError | 'no-data' } | undefined> {
    const found = await this.finishedEvent(organizer, slug);
    if (!found) return undefined;
    const { data, opinions } = found;
    if (!opinions.length && !data.sales?.orders) return { error: 'no-data' };
    const answer = await this.ask(organizer, summaryPrompt(data, opinions, locale));
    if ('error' in answer) return answer;
    const list = (value: unknown) =>
      Array.isArray(value)
        ? value.slice(0, 5).map((item) => sentence(item, 300)).filter((item) => item !== undefined)
        : undefined;
    const overview = sentence(answer.json['overview'], 1200);
    const [liked, improve, next] = [list(answer.json['liked']), list(answer.json['improve']), list(answer.json['next'])];
    return overview && liked && improve && next ? { overview, liked, improve, next } : { error: 'failed' };
  }

  private async ask(
    organizer: Desk, request: AiRequest,
  ): Promise<{ json: Record<string, unknown> } | { error: AiError }> {
    // Fără cheie nu pleacă nimic, deci nici limita nu se consumă.
    if (this.ai.off) return { error: 'unavailable' };
    const allowed = organizer.demo
      ? this.aiDemoPerAddress.allow(organizer.address) && this.aiDemoPerDay.allow('demo')
      : this.aiPerAccount.allow(organizer.userId) && this.aiPerDay.allow('toate');
    if (!allowed) return { error: 'limit' };
    const answer = await this.ai(request);
    if ('error' in answer) return answer;
    const { json } = answer;
    return typeof json === 'object' && json !== null ? { json: json as Record<string, unknown> } : { error: 'failed' };
  }
}
