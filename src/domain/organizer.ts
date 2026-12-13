import type { Audience } from './audience';
import type { Insights } from './insights';
import { parseSite, type Site } from './live';
import { isLocalTime, isPlayable, programDay, realMinutes, toLocal, toMinutes, wallClock, CHANGEOVER, type ProgramSet } from './program';
import { EVENT_KINDS, type EventKind, type StageSet } from './types';

/**
 * Contul demo e public, ca pe proto: datele lui sunt afișate pe pagina de autentificare. Are toate
 * evenimentele cu bilete demo, dintre care unele există în realitate, fără legătură cu organizatorii lor. Serverul nu îl lasă să schimbe parola, să se șteargă sau să scrie în restul aplicației.
 */
export const DEMO_ORGANIZER = {
  name: 'Organizator demo',
  /** Numele arătat în interfață, pe limbi; în bază rămâne cel românesc. */
  names: { ro: 'Organizator demo', en: 'Demo organiser' },
  email: 'demo@demo.ro',
  /** Mai scurtă decât MIN_PASSWORD, ca pe proto: e publică oricum, iar excepția e doar a contului demo. */
  password: 'demo123',
  /** Adrese folosite de contul demo în versiuni mai vechi: rămân rezervate și se șterg la prima intrare. */
  oldEmails: ['organizator@demo.test'],
} as const;

export const isDemoEmail = (email: string) => email === DEMO_ORGANIZER.email || DEMO_ORGANIZER.oldEmails.some((old) => old === email);

export const MIN_PASSWORD = 10;
/** scrypt acceptă oricât, dar un text uriaș ar ține serverul ocupat degeaba. */
export const MAX_PASSWORD = 200;

export function parseEmail(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email) ? email : undefined;
}

export const isPassword = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= MIN_PASSWORD && value.length <= MAX_PASSWORD;

/** Planul unui eveniment, văzut doar de organizatorul lui. Nu se publică. */
export interface DraftContent {
  title: string;
  description: string;
  city: string;
  venue: string;
  startDate: string;
  capacity: number;
  /** Prețul biletului, în lei. */
  price: number;
  sets: ProgramSet[];
  budget: { label: string; amount: number }[];
  /** Tipuri de sponsori potriviți, nu firme anume. */
  sponsors: string[];
  tips: string[];
  /** Câți cumpărători estimează asistentul; lipsește la planurile făcute de mână. */
  attendance?: Attendance;
  /** Cel mult trei trepte de preț propuse, în lei, de la cea mai ieftină. */
  prices?: PriceTier[];
  /** Conturul și zonele desenate pe hartă; lipsește până desenează organizatorul. */
  site?: Site;
  /** Discuția cu asistentul din care a ieșit planul, ca să poată fi reluată; doar ultimele replici. */
  chat?: ChatLine[];
  /** Tipurile de bilet cu care se publică; fără ele, un singur tip la prețul și capacitatea planului. */
  tickets?: TicketPlan[];
  /** Intrare liberă: un singur tip de bilet, la 0 lei; fanii tot își rezervă locul. */
  free?: true;
  /** Participanți adăugați de mână, care nu sunt în catalogul nostru; seturile îi numesc prin id. */
  performers?: Performer[];
  /** Tipul evenimentului; fără el, muzică. */
  kind?: EventKind;
  /** Numele sub care apare organizatorul și, opțional, brandul care prezintă evenimentul. */
  organizer?: string;
  partner?: string;
  /** Ultima zi, când evenimentul ține mai multe zile. */
  endDate?: string;
  /** Câte bilete poate lua un cumpărător într-o comandă. */
  maxPerBuyer?: number;
  /** Ora locală de la care se vând biletele: „2027-05-01T10:00”. */
  saleStart?: string;
  /** Regulamentul pe care îl acceptă cumpărătorii. */
  rules?: string;
  /** Versiunea imaginii încărcate; imaginea stă separat, pe server. O pune serverul la încărcare. */
  photo?: string;
}

export interface ChatLine { mine: boolean; text: string }

export const TICKET_KINDS = ['pass', 'day', 'weekend'] as const;
/** Un tip de bilet construit de organizator: abonament, o zi sau weekend. Prețul e în lei. */
export interface TicketPlan { id: string; name: string; kind: (typeof TICKET_KINDS)[number]; price: number; capacity: number; details?: string }
export const BUYER_LIMITS = [1, 2, 4, 6] as const;
export interface Performer { id: string; name: string }
/** Id-urile participanților adăugați de mână; niciun artist din catalog nu începe cu „x-”. */
export const PERFORMER_ID = /^x-[a-z0-9]{4,12}$/;

export interface Attendance { low: number; mid: number; high: number }
export interface PriceTier { label: string; price: number }

export const DRAFT_LIMITS = {
  title: 80, description: 1200, city: 40, venue: 80, stage: 40, capacity: 200_000, price: 10_000,
  days: 4, sets: 60, budget: 12, label: 60, amount: 100_000_000, ideas: 8, idea: 200, setMinutes: 360,
  tiers: 3, tier: 30, chat: 40, chatLine: 1500, tickets: 6, ticket: 30, ticketDetails: 120, organizer: 60, rules: 2000, performers: 30, performer: 60,
} as const;

/** Cât poate scrie organizatorul într-un mesaj către asistent. */
export const MAX_BRIEF = 600;

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' && value.trim().length <= max ? value.trim() : undefined;
const whole = (value: unknown, max: number): number | undefined =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max ? value : undefined;
export const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && isLocalTime(`${value}T12:00`);
function list<T>(value: unknown, max: number, parse: (item: unknown) => T | undefined): T[] | undefined {
  if (!Array.isArray(value) || value.length > max) return undefined;
  const items = value.map(parse);
  return items.every((item) => item !== undefined) ? (items as T[]) : undefined;
}
const fields = (value: unknown) => (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;

export const addDays = (day: string, count: number) => toLocal(toMinutes(`${day}T12:00`) + count * 1440).slice(0, 10);

export type DraftError = 'invalid' | 'overlap';

/** Citește un plan venit din browser sau de la Gemini. Nu păstrează nimic ce nu recunoaște. */
export function parseDraft(body: unknown, artistExists: (id: string) => boolean): DraftContent | DraftError {
  const b = fields(body);
  const L = DRAFT_LIMITS;
  const [title, description, city, venue] = [
    text(b['title'], L.title), text(b['description'], L.description), text(b['city'], L.city), text(b['venue'], L.venue),
  ];
  const capacity = whole(b['capacity'], L.capacity);
  const price = whole(b['price'], L.price);
  const startDate = b['startDate'];
  if (!title || description === undefined || city === undefined || venue === undefined) return 'invalid';
  if (capacity === undefined || price === undefined || !isDay(startDate)) return 'invalid';
  const lastDay = addDays(startDate, L.days - 1);
  // Câmpurile de prezentare sunt opționale; unul greșit strică toată ciorna, ca să nu se piardă pe tăcute.
  const kind = b['kind'] == null ? undefined : EVENT_KINDS.find((one) => one === b['kind']);
  const [organizer, partner, rules] = [text(b['organizer'] ?? '', L.organizer), text(b['partner'] ?? '', L.organizer), text(b['rules'] ?? '', L.rules)];
  const endDate = b['endDate'] == null || b['endDate'] === '' ? undefined : b['endDate'];
  const saleStart = b['saleStart'] == null || b['saleStart'] === '' ? undefined : b['saleStart'];
  const maxPerBuyer = b['maxPerBuyer'] == null ? undefined : BUYER_LIMITS.find((one) => one === b['maxPerBuyer']);
  if ((b['kind'] != null && !kind) || organizer === undefined || partner === undefined || rules === undefined) return 'invalid';
  if (endDate !== undefined && (!isDay(endDate) || endDate < startDate || endDate > lastDay)) return 'invalid';
  if (saleStart !== undefined && !isLocalTime(saleStart)) return 'invalid';
  if (b['maxPerBuyer'] != null && !maxPerBuyer) return 'invalid';

  const performers = b['performers'] == null ? [] : list(b['performers'], L.performers, (item): Performer | undefined => {
    const { id } = fields(item);
    const name = text(fields(item)['name'], L.performer);
    return name && typeof id === 'string' && PERFORMER_ID.test(id) ? { id, name } : undefined;
  });
  if (!performers || new Set(performers.map((one) => one.id)).size !== performers.length) return 'invalid';
  const known = (id: string) => performers.some((one) => one.id === id) || artistExists(id);
  if (b['free'] != null && typeof b['free'] !== 'boolean') return 'invalid';

  const sets = list(b['sets'], L.sets, (item): ProgramSet | undefined => {
    const s = fields(item);
    const stage = text(s['stage'], L.stage);
    const { id, artistId, start, end } = s;
    if (!stage || typeof id !== 'string' || !/^[\w-]{1,24}$/.test(id)) return undefined;
    if (typeof artistId !== 'string' || !known(artistId) || !isLocalTime(start) || !isLocalTime(end)) return undefined;
    const day = programDay({ start });
    const minutes = realMinutes({ start, end });
    if (day < startDate || day > lastDay || minutes <= 0 || minutes > L.setMinutes) return undefined;
    return { id, artistId, stage, start, end };
  });
  const budget = list(b['budget'], L.budget, (item) => {
    const label = text(fields(item)['label'], L.label);
    const amount = whole(fields(item)['amount'], L.amount);
    return label && amount !== undefined ? { label, amount } : undefined;
  });
  const idea = (item: unknown) => text(item, L.idea) || undefined;
  const sponsors = list(b['sponsors'], L.ideas, idea);
  const tips = list(b['tips'], L.ideas, idea);
  if (!sets || !budget || !sponsors || !tips || new Set(sets.map((set) => set.id)).size !== sets.length) return 'invalid';
  if (!isPlayable(sets)) return 'overlap';

  // Estimările asistentului sunt opționale, dar dacă vin, trebuie să fie întregi și în ordine.
  let attendance: Attendance | undefined;
  if (b['attendance'] != null) {
    const a = fields(b['attendance']);
    const [low, mid, high] = [whole(a['low'], L.capacity), whole(a['mid'], L.capacity), whole(a['high'], L.capacity)];
    if (low === undefined || mid === undefined || high === undefined || low > mid || mid > high) return 'invalid';
    attendance = { low, mid, high };
  }
  let prices: PriceTier[] | undefined;
  if (b['prices'] != null) {
    prices = list(b['prices'], L.tiers, (item) => {
      const label = text(fields(item)['label'], L.tier);
      const tier = whole(fields(item)['price'], L.price);
      return label && tier !== undefined ? { label, price: tier } : undefined;
    });
    if (!prices) return 'invalid';
  }
  let site: Site | undefined;
  if (b['site'] != null) {
    site = parseSite(b['site']);
    if (!site) return 'invalid';
  }
  let tickets: TicketPlan[] | undefined;
  if (b['tickets'] != null) {
    tickets = list(b['tickets'], L.tickets, (item): TicketPlan | undefined => {
      const t = fields(item);
      const name = text(t['name'], L.ticket);
      const [cost, limit] = [whole(t['price'], L.price), whole(t['capacity'], L.capacity)];
      const kind = TICKET_KINDS.find((one) => one === t['kind']);
      if (!name || !kind || cost === undefined || !limit || typeof t['id'] !== 'string' || !/^[\w-]{1,24}$/.test(t['id'])) return undefined;
      const details = text(t['details'], L.ticketDetails);
      return { id: t['id'], name, kind, price: cost, capacity: limit, ...(details && { details }) };
    });
    if (!tickets || new Set(tickets.map((one) => one.id)).size !== tickets.length) return 'invalid';
  }
  let chat: ChatLine[] | undefined;
  if (b['chat'] != null) {
    // Păstrăm sfârșitul discuției; replicile sunt text simplu, afișat ca text.
    chat = list(Array.isArray(b['chat']) ? b['chat'].slice(-L.chat) : b['chat'], L.chat, (item): ChatLine | undefined => {
      const line = text(fields(item)['text'], L.chatLine);
      return line && typeof fields(item)['mine'] === 'boolean' ? { mine: fields(item)['mine'] as boolean, text: line } : undefined;
    });
    if (!chat) return 'invalid';
  }
  return {
    title, description, city, venue, startDate, capacity, price, sets, budget, sponsors, tips,
    ...(chat?.length && { chat }), ...(tickets?.length && { tickets }),
    ...(b['free'] === true && { free: true as const }),
    // Rămân doar participanții care chiar apar în program.
    ...(performers.some((one) => sets.some((set) => set.artistId === one.id)) && { performers: performers.filter((one) => sets.some((set) => set.artistId === one.id)) }),
    ...(kind && { kind }), ...(organizer && { organizer }), ...(partner && { partner }), ...(rules && { rules }),
    ...(endDate && endDate > startDate && { endDate }), ...(saleStart && { saleStart }), ...(maxPerBuyer && { maxPerBuyer }),
    ...(typeof b['photo'] === 'string' && /^[0-9a-f]{8}$/.test(b['photo']) && { photo: b['photo'] }),
    ...(attendance && { attendance }), ...(prices?.length && { prices }),
    ...(site && (site.perimeter.length || site.zones.length) && { site }),
  };
}

export { wallClock };

/** Seturile din catalog au fus orar; aici păstrăm ora de pe afiș. */
export const toProgram = (sets: readonly StageSet[]): ProgramSet[] =>
  sets.map(({ artistId, stage, start, end }, i) => ({
    id: `s${i + 1}`, artistId, stage,
    start: wallClock(Date.parse(start)), end: wallClock(Date.parse(end)),
  }));

export interface LineupIdea {
  artistId: string;
  /** Ziua, de la 1. */
  day: number;
  stage: string;
  minutes: number;
}

/**
 * Transformă lista de artiști în ore: pe fiecare scenă, unul după altul, în ordinea primită.
 * Orele le calculăm noi, nu modelul, deci seturile nu se pot suprapune pe o scenă.
 */
export function layOut(
  lineup: readonly LineupIdea[], startDate: string, startTime: string,
  /** Minutul la care începe deja o scenă într-o zi, dacă planul avea unul. */
  opening: (day: number, stage: string) => number | undefined = () => undefined,
): ProgramSet[] {
  const next = new Map<string, number>();
  return lineup.map((idea, i) => {
    const key = `${idea.day} ${idea.stage}`;
    const start = next.get(key) ?? opening(idea.day, idea.stage) ?? toMinutes(`${addDays(startDate, idea.day - 1)}T${startTime}`);
    const end = start + idea.minutes;
    next.set(key, end + CHANGEOVER);
    return { id: `s${i + 1}`, artistId: idea.artistId, stage: idea.stage, start: toLocal(start), end: toLocal(end) };
  });
}

export const budgetTotal = (draft: Pick<DraftContent, 'budget'>) => draft.budget.reduce((sum, { amount }) => sum + amount, 0);

/** Câte bilete acoperă bugetul; null dacă intrarea e gratuită. Nu ține cont de taxe și comisioane. */
export const breakEven = (draft: Pick<DraftContent, 'budget' | 'price'>) =>
  draft.price > 0 ? Math.ceil(budgetTotal(draft) / draft.price) : null;

/** Contractul dintre server și paginile organizatorului. */
export interface OrganizerEvent {
  slug: string;
  title: string;
  city: string;
  startDate: string;
  endDate: string;
  photo: string | null;
  ended: boolean;
  hasProgram: boolean;
  /** Evenimentul există, dar organizatorul lui nu are legătură cu aplicația; biletele sunt demo. */
  real: boolean;
  /** Publicat de acest organizator dintr-o ciornă; se poate retrage cât timp nu s-a vândut nimic. */
  published: boolean;
  /** null când evenimentul nu are bilete în aplicație. Sumele sunt în bani. */
  sales: {
    sold: number; held: number; capacity: number;
    /** Înainte de reduceri. */
    gross: number; discount: number;
    /** După reduceri; comisionul plătit de cumpărător rămâne la platformă. */
    net: number;
    orders: number;
    /** Cel mai mic preț de bilet. */
    from: number;
  } | null;
}

export interface OrganizerData {
  name: string;
  email: string;
  demo: boolean;
  events: OrganizerEvent[];
  /** published: adresa evenimentului public făcut din această ciornă. */
  drafts: { id: string; title: string; city: string; venue: string; startDate: string; sets: number; price: number; photo?: string; published?: string }[];
}

/** Publicul potrivit pentru line-up-ul unei ciorne sau al unui eveniment. Numele artiștilor sunt deja puse. */
export interface AudienceData extends Omit<Audience, 'artists'> {
  id: string;
  draft: boolean;
  title: string;
  city: string;
  artists: { name: string; reach: number }[];
}

/** Analiza planului din constructor, cu numele artiștilor deja puse. */
export interface InsightsData extends Omit<Insights, 'audience'> {
  audience: Omit<Audience, 'artists'> & { artists: { name: string; reach: number }[] };
  /** Numele artiștilor pomeniți în sugestii, după id. */
  names: Record<string, string>;
}

export interface DraftData extends DraftContent {
  id: string;
}

/** Numele artiștilor din plan, după id. */
export type ArtistNames = Record<string, string>;

export interface ProgramData {
  /** Programul unei ciorne se poate salva; al unui eveniment publicat doar se simulează. */
  id: string;
  draft: boolean;
  /** Evenimentul există, dar organizatorul lui nu are legătură cu aplicația. */
  real: boolean;
  title: string;
  sets: ProgramSet[];
  names: ArtistNames;
  /** Seturile care au început deja, deci nu se mai pot muta. */
  started: string[];
  clashes: { a: string; b: string; minutes: number; common: number }[];
  score: number;
}

/** De ce nu a răspuns Gemini. */
export type AiError = 'unavailable' | 'refused' | 'limit' | 'failed';

export interface OptimizedData {
  sets: ProgramSet[];
  clashes: ProgramData['clashes'];
  score: number;
  /** Cine a găsit programul arătat. */
  source: 'ai' | 'algorithm' | 'same';
  explanation: string | null;
  aiError: AiError | null;
}

export interface BuildData {
  reply: string;
  draft: DraftContent;
}

export interface EventSummary {
  overview: string;
  liked: string[];
  improve: string[];
  next: string[];
}

export interface FinishedData {
  slug: string;
  /** Evenimentul există, dar organizatorul lui nu are legătură cu aplicația. */
  real: boolean;
  title: string;
  city: string;
  startDate: string;
  endDate: string;
  /** Recenzii cu stele, câte una de om, și media lor. */
  reviews: number;
  average: number | null;
  /** Toate postările despre eveniment și câte dintre ele sunt scrise de fani inventați. */
  posts: number;
  demo: number;
  /** null când evenimentul nu a vândut bilete prin aplicație. */
  sales: { orders: number; sold: number; capacity: number; net: number } | null;
  /** Câteva păreri din feed, fără autor. */
  quotes: { stars: number | null; text: string; demo: boolean; ticket: boolean }[];
}
