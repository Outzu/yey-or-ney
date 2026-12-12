import type { Contact } from './contact';
import type { EventKind } from './types';
import type { FitNote, Reason, Verdict } from './matching';
import type { FanPrefs } from './taste';
import type { Genre, Price } from './types';

/** Contractul dintre server (/api) și browser. */

export const LOCALES = ['ro', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export interface SessionData {
  locale: Locale;
  fan: { id: string; name: string };
  fans: { id: string; name: string; artists: string[] }[];
  /** null pentru vizitatori, care folosesc fanii demo. */
  user: { name: string; handle: string; photo: string | null; hasTaste: boolean; unread: number; organizer: boolean } | null;
  signInOptions: SignInOption[];
}

export type LinkedService = 'google' | 'spotify';
export type SignInOption = LinkedService | 'local';

/** Servicii din care putem citi, la cerere, artiștii ascultați. */
export const MUSIC_SOURCES = ['spotify', 'youtube'] as const;
export type MusicSource = (typeof MUSIC_SOURCES)[number];

export const SERVICE_NAMES: Record<LinkedService | MusicSource, string> = {
  google: 'Google',
  spotify: 'Spotify',
  youtube: 'YouTube',
};

export interface PhotoCreditData {
  name: string;
  author: string;
  licence: string;
  licenceUrl?: string;
  source: string;
}

export interface PhotoCreditsData {
  artists: PhotoCreditData[];
  fans: PhotoCreditData[];
}

export interface ArtistOption {
  id: string;
  name: string;
  photo: string | null;
  genres: Genre[];
}

export interface AccountData {
  name: string;
  handle: string;
  isPublic: boolean;
  showArtists: boolean;
  showEvents: boolean;
  city: string;
  photo: string | null;
  links: LinkedService[];
  artists: { id: string; name: string; weight: number }[];
  /** Serviciile pentru care serverul are chei. */
  musicSources: MusicSource[];
  /** Artiștii tocmai găsiți în conturile muzicale, încă neconfirmați; null dacă nu s-a căutat. */
  found: { sources: MusicSource[]; artists: string[] } | null;
  /** Răspunsurile din chestionar în afara artiștilor. */
  prefs: FanPrefs;
}

export interface ProfileData {
  name: string;
  handle: string;
  city: string;
  photo: string | null;
  /** ISO 8601 */
  since: string;
  isPublic: boolean;
  isOwner: boolean;
  /** null când utilizatorul a ales să ascundă secțiunea. Proprietarul își vede tot profilul. */
  music: {
    artists: { id: string; name: string; genre: Genre | null; photo: string | null }[];
    /** Ponderea fiecărui gen, 0..1 față de cel mai ascultat. */
    genres: { genre: Genre; share: number }[];
  } | null;
  events: { slug: string; title: string; city: string; startDate: string }[] | null;
  /** Doar pentru proprietar: ce i se potrivește cel mai bine. */
  matches: EventCardData[];
}

/** direct: îl asculți; close: artist sau gen apropiat. */
export type ArtistKind = 'direct' | 'close' | 'none';

export interface EventCardData {
  slug: string;
  title: string;
  startDate: string;
  endDate: string;
  venue: string;
  city: string;
  lat: number;
  lng: number;
  price: Price | null;
  fictional: boolean;
  /** S-a terminat deja. */
  ended: boolean;
  /** Afișul se arată întreg; peste fotografie scriem titlul. */
  photo: { src: string; kind: 'poster' | 'photo' } | null;
  score: number;
  verdict: Verdict;
  reason: Reason;
  topArtists: { name: string; kind: ArtistKind }[];
  moreArtists: number;
  /** Ce au schimbat în scor felul serii, drumul și bugetul; lipsește când nu s-a aplicat nimic. */
  fit?: FitNote[];
}

export interface SetRow {
  key: string;
  artist: string;
  photo: string | null;
  stage: string;
  start: string;
  end: string;
  score: number;
  verdict: Verdict;
  inPlan: boolean;
  clashesWith?: string;
}

export interface ScheduleDay {
  day: string;
  sets: SetRow[];
}

export interface ArtistRow {
  name: string;
  photo: string | null;
  score: number;
  verdict: Verdict;
  reason: Reason;
  day?: string;
}

export interface EventDetailsData extends EventCardData {
  /** Biletele se cumpără chiar de la noi. */
  onSale: boolean;
  website?: string;
  checkedAt?: string;
  unverified: boolean;
  /** Publicat de un organizator din Event Builder. */
  published: boolean;
  /** Ce a declarat organizatorul la publicare. */
  kind: EventKind | null;
  organizer: string | null;
  partner: string | null;
  rules: string | null;
  description: Translated | null;
  artists: ArtistRow[];
  /** Goale când organizatorul nu a publicat încă orele. */
  schedule: ScheduleDay[];
  plan: ScheduleDay[];
  missed: SetRow[];
}

/** Evenimentele găsite și valorile din care se aleg filtrele. */
export interface EventSearchData {
  events: EventCardData[];
  /** Cele mai discutate evenimente care urmează, indiferent de filtre. */
  trending: EventCardData[];
  cities: string[];
  genres: Genre[];
  /** Anul din „Vara 2027”, calculat pe server. */
  summer: number;
}

export type Translated = Record<Locale, string>;

export type SaleEvent = Pick<
  EventCardData,
  'slug' | 'title' | 'startDate' | 'endDate' | 'venue' | 'city'
> & {
  /** Eveniment existent, dar cu bilete demo, fără legătură cu organizatorul lui. */
  real: boolean;
  /** Publicat de un organizator din Event Builder; biletele rămân demo. */
  published: boolean;
  /** Imaginea evenimentului, tipărită pe bilet; null când nu are. */
  photo: string | null;
};

/** Toate sumele din vânzări sunt în bani: 100 = 1 RON. */
export interface SaleData {
  event: SaleEvent;
  waitingRoom: boolean;
  maxTickets: number;
  /** Când începe vânzarea, dacă nu a început încă (ISO). */
  opensAt: string | null;
  /** Regulamentul organizatorului. */
  rules: string | null;
  types: { id: string; name: Translated; price: number; available: number; details?: string }[];
}

export interface OrderData {
  id: string;
  event: SaleEvent;
  /** paying: plata e deschisă la Stripe. */
  status: 'open' | 'paying' | 'paid' | 'closed';
  /** Milisecunde până se eliberează locurile. */
  remaining: number;
  lines: { type: string; name: Translated; price: number; quantity: number }[];
  promo: string;
  subtotal: number;
  discount: number;
  /** Comisionul platformei. */
  fee: number;
  total: number;
  payWith: 'stripe' | 'demo';
  method: 'stripe' | 'demo' | null;
  contact: Contact | null;
  payUrl: string | null;
  tickets: { name: Translated; code: string; qr: { size: number; path: string } }[];
}

export interface SalesReport {
  event: SaleEvent;
  orders: number;
  gross: number;
  discount: number;
  net: number;
  waiting: number;
  types: {
    name: Translated; price: number; capacity: number; sold: number; held: number; available: number;
  }[];
  promos: { code: string; used: number; maxUses: number }[];
  days: { day: string; net: number }[];
}

/** you: utilizatorul curent; friend: alt cont; demo: fan inventat, adăugat cu „Prieteni demo”. */
export type MemberKind = 'you' | 'friend' | 'demo';

export interface GroupMember {
  name: string;
  kind: MemberKind;
  /** Ca pe profil: poza și artiștii altora apar doar dacă și-au făcut profilul public. */
  photo: string | null;
  artists: string[];
  /** Fără artiști aleși, membrul nu intră încă în scor. */
  hasTaste: boolean;
}

export interface GroupSummary {
  id: string;
  name: string;
  photo: string | null;
  members: number;
  isOwner: boolean;
  isPublic: boolean;
  /** Câteva fețe pentru card; null = inițiala. */
  faces: { name: string; photo: string | null }[];
}

export interface PublicGroupSummary {
  id: string;
  name: string;
  photo: string | null;
  owner: string | null;
  description: Translated | null;
  /** Grup demonstrativ, cu influencer și membri inventați. */
  demo: boolean;
  /** Grup demo pus pe numele unei persoane reale, ca exemplu: neoficial. */
  unofficial: boolean;
  /** Cei mai ascultați artiști; doar la grupurile demo. */
  artists: string[];
  members: number;
  posts: number;
}

export interface GroupsData {
  /** null pentru vizitatori. */
  groups: GroupSummary[] | null;
  publicGroups: PublicGroupSummary[];
}

/** Evenimentul văzut de grup: score și verdict sunt ale grupului. */
export interface GroupEventData extends EventCardData {
  members: { name: string; score: number; verdict: Verdict }[];
  leastSatisfied: { name: string; score: number };
}

export interface GroupData {
  isPublic: false;
  /** null pentru grupul demo al vizitatorilor, care nu se salvează. */
  id: string | null;
  name: string;
  photo: string | null;
  code: string | null;
  isOwner: boolean;
  demoFriends: boolean;
  /** Cât de apropiate sunt gusturile tale de ale celorlalți membri; null când nu e cu cine compara. */
  chemistry: number | null;
  members: GroupMember[];
  events: GroupEventData[];
}

/** Grupul public, văzut de oricine. Nu conține scorurile sau gusturile unui membru anume. */
export interface PublicGroupData {
  isPublic: true;
  id: string;
  name: string;
  photo: string | null;
  code: string | null;
  demo: boolean;
  /** Vezi PublicGroupSummary.unofficial. */
  unofficial: boolean;
  isOwner: boolean;
  isMember: boolean;
  memberCount: number;
  /** Lipsește când proprietarul are profilul privat. */
  owner: { name: string; handle: string; photo: string | null } | null;
  description: Translated | null;
  /** Cât de apropiate sunt gusturile tale de ale grupului; null fără artiști aleși. */
  chemistry: number | null;
  /** Doar tu și membrii cu profil public. */
  members: GroupMember[];
  /** Scorul cardului e al tău; groupScore e al grupului. */
  events: (EventCardData & { groupScore: number; hostGoing: boolean })[];
  genres: { genre: Genre; share: number }[];
  topArtists: { name: string; photo: string | null }[];
  posts: {
    name: string;
    photo: string | null;
    date: string;
    event: { slug: string; title: string } | null;
    text: Translated;
    likes: number;
    comments: { name: string; text: Translated }[];
  }[];
}

export type GroupView = GroupData | PublicGroupData;

export interface InviteData {
  code: string;
  name: string;
  owner: string;
  members: number;
  /** Utilizatorul curent e deja în grup. */
  isMember: boolean;
}

export interface FeedAuthor {
  name: string;
  photo: string | null;
  /** Fan inventat, folosit ca feed-ul să nu fie gol. */
  demo: boolean;
}

export interface FeedComment {
  id: string;
  author: FeedAuthor;
  text: string;
  createdAt: string;
}

export interface FeedPost {
  id: string;
  /** null când postarea nu e despre un eveniment. */
  slug: string | null;
  author: FeedAuthor;
  isMine: boolean;
  text: string;
  /** null pentru o postare simplă, 1–5 pentru o recenzie. */
  stars: number | null;
  /** Autorul avea bilet plătit la eveniment când a scris; îl verifică serverul. */
  verified: boolean;
  moment: 'before' | 'live' | 'after' | null;
  photos: string[];
  likes: number;
  liked: boolean;
  comments: FeedComment[];
  createdAt: string;
}

/** Postările unui eveniment sau, cu slug null, postări la rând fără eveniment. */
export interface FeedEventGroup {
  slug: string | null;
  title: string;
  startDate: string;
  endDate: string;
  /** Media stelelor din recenzii; null fără recenzii. */
  average: number | null;
  reviews: number;
  posts: FeedPost[];
}

export interface FeedData {
  /** Evenimentul filtrat din URL, dacă există. */
  event: { slug: string; title: string } | null;
  events: FeedEventGroup[];
  /** Evenimentele despre care poți scrie, cele cu bilet primele; recenzii, doar după ce au început. Gol fără cont. */
  postable: { slug: string; title: string; reviewable: boolean }[];
  signedIn: boolean;
}

export type NotificationKind = 'like' | 'comment' | 'points' | 'arrived';

export interface NotificationData {
  id: string;
  kind: NotificationKind;
  /** Cine a apreciat, a comentat sau a ajuns. */
  actor: string;
  slug: string | null;
  /** Numele evenimentului, pentru sosiri. */
  event: string | null;
  /** Pentru puncte: câte și pentru ce. */
  points: number | null;
  reason: string | null;
  read: boolean;
  createdAt: string;
}

export interface RewardsData {
  points: number;
  /** Ce se plătește o singură dată: profil, chestionar, primul grup. */
  steps: { kind: string; points: number; done: boolean }[];
  /** Ce se repetă: cât aduce o dată, plafonul pe zi și cât s-a strâns azi. */
  daily: { kind: string; points: number; cap: number; today: number }[];
  dailyCap: number;
  today: number;
  /** De unde vin punctele strânse până acum. */
  earned: { kind: string; points: number }[];
  reviewPoints: number;
  rewards: { cost: number; percent: number; affordable: boolean }[];
  codes: { code: string; percent: number; used: boolean; createdAt: string }[];
}
