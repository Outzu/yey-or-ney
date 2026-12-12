/*
 * Harta live a unui eveniment. Deocamdată mulțimea e simulată: nimeni nu își trimite locația.
 * Simularea depinde doar de ceas, deci toți cei care privesc văd aceeași hartă.
 */

export interface Point { lat: number; lng: number }

export const ZONE_KINDS = ['stage', 'entrance', 'bar', 'food', 'toilets', 'aid', 'camping'] as const;
export type ZoneKind = (typeof ZONE_KINDS)[number];
export interface Zone extends Point { name: string; kind: ZoneKind }

/** Incinta, desenată de organizator: conturul și punctele din interior. */
export interface Site { perimeter: Point[]; zones: Zone[] }

export const SITE_LIMITS = { perimeter: 40, zones: 20, name: 40 } as const;

export type FriendStatus = 'here' | 'coming' | 'home';

export interface LiveData {
  event: { slug: string; title: string; venue: string; city: string; lat: number; lng: number };
  site: Site;
  /** false când conturul e pus de noi, nu desenat de organizator. */
  drawn: boolean;
  counts: { here: number; coming: number; home: number };
  /** Câți ajung în următoarea jumătate de oră. */
  arriving: number;
  /** Oameni pe metru pătrat: media pe toată incinta și cel mai aglomerat pătrat. `area` e suprafața incintei, în m². */
  density: { average: number; peak: number; area: number };
  /** Mulțimea din incintă, pe pătrate: totaluri, nu persoane. */
  heat: (Point & { people: number })[];
  /** Cei de pe drum, grupați pe zone. */
  travelling: (Point & { people: number })[];
  zones: (Zone & { people: number })[];
  /** null pentru vizitatori: prietenii se văd doar cu cont. */
  friends: (Point & { id: string; name: string; photo: string | null; status: FriendStatus })[] | null;
  /** La câte secunde se schimbă datele. */
  every: number;
}

const CITIES: Record<string, Point> = {
  'bucurești': { lat: 44.4268, lng: 26.1025 }, 'cluj-napoca': { lat: 46.7712, lng: 23.6236 }, 'iași': { lat: 47.1585, lng: 27.6014 },
  'timișoara': { lat: 45.7489, lng: 21.2087 }, 'constanța': { lat: 44.1598, lng: 28.6348 }, 'brașov': { lat: 45.6427, lng: 25.5887 },
  'sibiu': { lat: 45.7983, lng: 24.1256 }, 'craiova': { lat: 44.3302, lng: 23.7949 }, 'oradea': { lat: 47.0465, lng: 21.9189 },
  'costinești': { lat: 43.9486, lng: 28.6347 }, 'mamaia': { lat: 44.2466, lng: 28.6187 }, 'bonțida': { lat: 46.9158, lng: 23.8103 },
};
const fold = (text: string) => text.trim().toLowerCase().replaceAll('ş', 'ș').replaceAll('ţ', 'ț');

/** Unde pornește harta editorului; null pentru un oraș pe care nu îl știm. */
export const cityCenter = (city: string): Point | null => CITIES[fold(city)] ?? null;

const isPoint = (value: unknown): value is Point => {
  const { lat, lng } = (value ?? {}) as Partial<Point>;
  return typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
};
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** Citește incinta trimisă de browser; undefined când nu e validă. */
export function parseSite(body: unknown): Site | undefined {
  const { perimeter, zones } = (body ?? {}) as { perimeter?: unknown; zones?: unknown };
  if (!Array.isArray(perimeter) || !Array.isArray(zones)) return undefined;
  if (perimeter.length > SITE_LIMITS.perimeter || zones.length > SITE_LIMITS.zones) return undefined;
  if (!perimeter.every(isPoint)) return undefined;
  const read: Zone[] = [];
  for (const zone of zones) {
    const { name, kind } = (zone ?? {}) as Partial<Zone>;
    if (!isPoint(zone) || typeof name !== 'string' || !ZONE_KINDS.includes(kind as ZoneKind)) return undefined;
    const trimmed = name.trim().slice(0, SITE_LIMITS.name);
    if (!trimmed) return undefined;
    read.push({ name: trimmed, kind: kind as ZoneKind, lat: round(zone.lat), lng: round(zone.lng) });
  }
  return { perimeter: perimeter.map(({ lat, lng }) => ({ lat: round(lat), lng: round(lng) })), zones: read };
}

const METRE = 1 / 111_320;
/** Mută un punct cu atâția metri spre est și spre nord. */
export const offset = ({ lat, lng }: Point, east: number, north: number): Point => ({
  lat: lat + north * METRE,
  lng: lng + (east * METRE) / Math.cos((lat * Math.PI) / 180),
});

/** Incinta pusă de noi când organizatorul nu a desenat una: un contur rotund și câte o zonă pentru fiecare scenă. */
export function defaultSite(center: Point, stages: readonly string[]): Site {
  const radius = 170;
  const perimeter = Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * 2 * Math.PI;
    const r = radius * (i % 2 ? 0.92 : 1.05);
    return offset(center, Math.cos(angle) * r, Math.sin(angle) * r);
  });
  const named = stages.length ? stages : ['Scena'];
  const zones: Zone[] = named.slice(0, 6).map((name, i) => {
    const angle = Math.PI / 2 + (i / named.length) * 2 * Math.PI;
    return { name, kind: 'stage', ...offset(center, Math.cos(angle) * 95, Math.sin(angle) * 95) };
  });
  const extra: [ZoneKind, number, number][] = [['entrance', -150, -40], ['bar', 20, -20], ['food', -60, 30], ['toilets', 110, -90], ['aid', -110, -100]];
  for (const [kind, east, north] of extra) zones.push({ name: kind, kind, ...offset(center, east, north) });
  return { perimeter, zones };
}

/** Un număr între 0 și 1, mereu același pentru aceeași sămânță. */
function noise(seed: number): number {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}

/** Cât ține o tură: plecat de acasă, drum, eveniment. */
export const CYCLE_MS = 6 * 60 * 1000;
/** Prietenii au o tură mai lungă: un punct cu nume care aleargă pe hartă nu se poate urmări. */
export const FRIEND_CYCLE_MS = 40 * 60 * 1000;
const AGENTS = 600;
const HOME = 0.24;
const ROAD = 0.16;
/** Cât atrage fiecare fel de zonă. */
const PULL: Record<ZoneKind, number> = { stage: 10, bar: 3, food: 2.5, entrance: 1.5, toilets: 1, aid: 0.2, camping: 2 };

/** Din ce direcții vin oamenii, în radiani de la est, invers acelor de ceas. */
export type Arc = readonly [from: number, to: number];
const ANYWHERE: Arc = [0, 2 * Math.PI];
/** Pentru un eveniment pe malul Mării Negre: nimeni nu vine dinspre apă. */
export const FROM_WEST: Arc = [Math.PI * 0.55, Math.PI * 1.45];

interface Agent extends Point { status: FriendStatus; zone: number; soon: boolean }

function agent(seed: number, center: Point, site: Site, now: number, [from, to]: Arc, cycle = CYCLE_MS): Agent {
  const phase = (now / cycle + noise(seed)) % 1;
  const angle = from + noise(seed + 1) * (to - from);
  const far = 2_000 + noise(seed + 2) ** 2 * 38_000;
  const home = offset(center, Math.cos(angle) * far, Math.sin(angle) * far);
  if (phase < HOME) return { ...home, status: 'home', zone: -1, soon: false };

  // Fiecare își alege o zonă după cât atrage ea, și stă lângă ea.
  const total = site.zones.reduce((sum, zone) => sum + PULL[zone.kind], 0);
  let pick = noise(seed + 3 + Math.floor(now / cycle + noise(seed))) * total;
  let zone = site.zones.findIndex((z) => (pick -= PULL[z.kind]) < 0);
  if (zone < 0) zone = site.zones.length - 1;
  const base = site.zones[zone] ?? center;
  const spread = 12 + noise(seed + 5) * 38;
  // Fără rest la împărțire: altfel punctul ar sări la fiecare tur complet.
  const drift = now / (cycle / 40) + noise(seed + 6) * 6.28;
  const spot = offset(base, Math.cos(noise(seed + 7) * 6.28 + drift / 6) * spread, Math.sin(noise(seed + 8) * 6.28 + drift / 6) * spread);
  if (phase >= HOME + ROAD) return { ...spot, status: 'here', zone, soon: false };

  const done = (phase - HOME) / ROAD;
  const gate = site.zones.find((z) => z.kind === 'entrance') ?? center;
  return {
    lat: home.lat + (gate.lat - home.lat) * done, lng: home.lng + (gate.lng - home.lng) * done,
    status: 'coming', zone: -1, soon: done > 0.5,
  };
}

function cluster(points: readonly Point[], cell: number, each: number): (Point & { people: number })[] {
  const cells = new Map<string, { lat: number; lng: number; count: number }>();
  for (const { lat, lng } of points) {
    const key = `${Math.round(lat / cell)}:${Math.round(lng / cell)}`;
    const found = cells.get(key) ?? { lat: 0, lng: 0, count: 0 };
    cells.set(key, { lat: found.lat + lat, lng: found.lng + lng, count: found.count + 1 });
  }
  return [...cells.values()].map(({ lat, lng, count }) => ({ lat: round(lat / count), lng: round(lng / count), people: Math.round(count * each) }));
}

/** Latura unui pătrat din heatmap, în metri. */
export const CELL = 22;

/** Suprafața incintei în m², din conturul ei. */
export function siteArea({ perimeter }: Site): number {
  if (perimeter.length < 3) return 0;
  const { lat } = perimeter[0]!;
  const east = Math.cos((lat * Math.PI) / 180) / METRE;
  let twice = 0;
  perimeter.forEach((a, i) => {
    const b = perimeter[(i + 1) % perimeter.length]!;
    twice += (a.lng * east) * (b.lat / METRE) - (b.lng * east) * (a.lat / METRE);
  });
  return Math.abs(twice) / 2;
}

/** Oameni pe m² în incintă: media și vârful (cel mai plin pătrat din heatmap). */
export function density(site: Site, here: number, heat: readonly { people: number }[]): LiveData['density'] {
  const area = siteArea(site);
  const two = (value: number) => Math.round(value * 100) / 100;
  return {
    average: area ? two(here / area) : 0,
    peak: two(Math.max(0, ...heat.map((cell) => cell.people)) / CELL ** 2),
    area: Math.round(area),
  };
}

export interface Crowd extends Pick<LiveData, 'counts' | 'arriving' | 'heat' | 'travelling'> {
  zones: number[];
  friends: (Point & { status: FriendStatus })[];
}

/** Mulțimea la un moment dat. `people` e câți oameni reprezintă toată simularea; `friends`, câți prieteni primesc un punct. */
export function simulate(center: Point, site: Site, people: number, friends: number, now: number, arc: Arc = ANYWHERE): Crowd {
  const each = people / AGENTS;
  const agents = Array.from({ length: AGENTS }, (_, i) => agent(i * 16 + 11, center, site, now, arc));
  const count = (status: FriendStatus) => Math.round(agents.filter((a) => a.status === status).length * each);
  const here = agents.filter((a) => a.status === 'here');
  return {
    // Cei de acasă sunt restul, ca rotunjirile să nu adauge sau să piardă pe cineva.
    counts: { here: count('here'), coming: count('coming'), home: Math.round(people) - count('here') - count('coming') },
    arriving: Math.round(agents.filter((a) => a.soon).length * each),
    heat: cluster(here, CELL * METRE, each),
    travelling: cluster(agents.filter((a) => a.status === 'coming'), 0.045, each),
    zones: site.zones.map((_, i) => Math.round(here.filter((a) => a.zone === i).length * each)),
    friends: Array.from({ length: friends }, (_, i) => {
      const { lat, lng, status } = agent(900_001 + i * 7_919, center, site, now, arc, FRIEND_CYCLE_MS);
      return { lat: round(lat), lng: round(lng), status };
    }),
  };
}
