import { addDays, DRAFT_LIMITS, isDay, layOut, parseDraft, type DraftContent, type LineupIdea } from '@/domain/organizer';
import { isLocalTime, isPlayable, programDay, toLocal, toMinutes, type ProgramSet } from '@/domain/program';

/** Ce propune modelul devine date de-ale noastre abia aici, după verificare. */

/** Un text scurt de la model, tăiat la o lungime rezonabilă. */
export function sentence(value: unknown, max: number): string | undefined {
  const text = typeof value === 'string' ? value.trim() : '';
  return text ? (text.length > max ? `${text.slice(0, max - 1)}…` : text) : undefined;
}

/** Ia din răspuns doar scena și ora; artistul și durata rămân cele din program. */
export function readProposal(original: readonly ProgramSet[], value: unknown): ProgramSet[] | undefined {
  if (!Array.isArray(value) || value.length !== original.length) return undefined;
  const sets: ProgramSet[] = [];
  for (const item of value as ({ id?: unknown; stage?: unknown; start?: unknown } | null)[]) {
    const before = original.find((set) => set.id === item?.id);
    if (!before || typeof item?.stage !== 'string' || !isLocalTime(item.start)) return undefined;
    const minutes = toMinutes(before.end) - toMinutes(before.start);
    sets.push({ ...before, stage: item.stage, start: item.start, end: toLocal(toMinutes(item.start) + minutes) });
  }
  return sets;
}

const clamp = (value: unknown, min: number, max: number, otherwise: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : otherwise;
const items = (value: unknown, max: number): Record<string, unknown>[] =>
  (Array.isArray(value) ? value : []).slice(0, max).map((item) => (typeof item === 'object' && item !== null ? item : {}));

/**
 * Aruncă artiștii necunoscuți, calculează orele, apoi trece planul prin verificarea oricărei ciorne.
 * Cu un plan de plecare: programul lui rămâne neatins dacă modelul spune că cererea nu îl privește,
 * iar când se schimbă fără altă oră de început, fiecare scenă începe la ora la care începea.
 */
export function readPlan(
  json: unknown, today: string, isArtist: (id: string) => boolean, before?: DraftContent,
): DraftContent | undefined {
  const plan = json as Record<string, unknown>;
  const L = DRAFT_LIMITS;
  let startDate: unknown = plan['startDate'];
  let sets: ProgramSet[];
  if (before?.sets.length && plan['keepProgram'] === true) {
    ({ startDate, sets } = before);
  } else {
    const { startTime } = plan;
    // Data aleasă de organizator rămâne a lui, chiar dacă a trecut; modelul nu are voie să propună una trecută.
    if (!isDay(startDate) || (startDate <= today && startDate !== before?.startDate)) return undefined;
    if (typeof startTime !== 'string' || !/^(1\d|2[0-3]):[0-5]\d$/.test(startTime)) return undefined;

    const seen = new Set<string>();
    const lineup = items(plan['lineup'], L.sets).flatMap(({ artistId, day, stage, minutes }): LineupIdea[] => {
      const name = sentence(stage, L.stage);
      const idea = { day: clamp(day, 1, L.days, 1), minutes: clamp(minutes, 15, L.setMinutes, 60) };
      // Același artist poate cânta în zile diferite, dar nu de două ori într-o seară.
      const once = `${String(artistId)} ${idea.day}`;
      if (typeof artistId !== 'string' || !isArtist(artistId) || seen.has(once) || !name) return [];
      seen.add(once);
      return [{ artistId, stage: name, ...idea }];
    });
    const day = startDate;
    // Dacă modelul a păstrat ora de început, fiecare scenă pornește când pornea; dacă a schimbat-o, a cerut-o organizatorul.
    const firstStart = before?.sets.map((set) => set.start).sort()[0]?.slice(11);
    const opening = (index: number, stage: string) => {
      if (before?.startDate !== day || startTime !== firstStart) return undefined;
      const starts = before.sets
        .filter((set) => set.stage === stage && programDay(set) === addDays(day, index - 1))
        .map((set) => toMinutes(set.start));
      return starts.length ? Math.min(...starts) : undefined;
    };
    // Ce trece de 06:00 ar ajunge în ziua următoare de festival.
    sets = layOut(lineup, day, startTime, opening).filter((set, i) =>
      toMinutes(set.end) <= toMinutes(`${day}T06:00`) + lineup[i]!.day * 1440);
    if (!sets.length || !isPlayable(sets)) return undefined;
  }

  const cut = (value: unknown, max: number) => sentence(value, max) ?? '';
  const ideas = (value: unknown) =>
    (Array.isArray(value) ? value : []).slice(0, L.ideas).map((idea) => cut(idea, L.idea)).filter(Boolean);
  const draft = parseDraft({
    title: cut(plan['title'], L.title),
    description: cut(plan['description'], L.description),
    city: cut(plan['city'], L.city),
    venue: cut(plan['venue'], L.venue),
    startDate,
    capacity: clamp(plan['capacity'], 0, L.capacity, 0),
    price: clamp(plan['price'], 0, L.price, 0),
    sets,
    budget: items(plan['budget'], L.budget)
      .map(({ label, amount }) => ({ label: cut(label, L.label), amount: clamp(amount, 0, L.amount, 0) }))
      .filter(({ label }) => label),
    sponsors: ideas(plan['sponsors']),
    tips: ideas(plan['tips']),
    attendance: readAttendance(plan['attendance'], before),
    prices: readPrices(plan['prices']) ?? before?.prices,
  }, isArtist);
  return typeof draft === 'string' ? undefined : draft;
}

/** Estimarea de public: trei numere întregi, puse în ordine. Fără una folosibilă, rămâne cea de dinainte. */
function readAttendance(value: unknown, before?: DraftContent) {
  const a = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const numbers = [a['low'], a['mid'], a['high']].map((one) => clamp(one, 0, DRAFT_LIMITS.capacity, -1));
  if (numbers.some((one) => one < 0) || !numbers[1]) return before?.attendance;
  const [low, mid, high] = numbers.sort((x, y) => x - y) as [number, number, number];
  return { low, mid, high };
}

/** Treptele de preț: cu nume, în lei, de la cea mai ieftină. */
function readPrices(value: unknown) {
  const L = DRAFT_LIMITS;
  const tiers = items(value, L.tiers).flatMap(({ label, price }) => {
    const name = sentence(label, L.tier);
    const amount = clamp(price, 0, L.price, -1);
    return name && amount >= 0 ? [{ label: name, price: amount }] : [];
  });
  return tiers.length ? tiers.sort((a, b) => a.price - b.price) : undefined;
}

const DATE = String.raw`\b\d{4}-\d\d-\d\d\b|\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b`;
const NUMBERS = new RegExp(String.raw`${DATE}|\+?\d[\d\s()./-]{7,}\d`, 'g');
const ONLY_DATE = new RegExp(`^(${DATE})$`);
const DOMAIN = String.raw`(?:[a-z0-9-]+\.)+[a-z]{2,}`;
const LINKS = new RegExp(
  String.raw`https?:\/\/\S+|www\.\S+|\b${DOMAIN}\/\S*|\b(?:[a-z0-9-]+\.)+(?:ro|com|net|org|eu|io|me|ly|gg|tv|app|md)\b`, 'gi',
);

/** Adrese, telefoane, linkuri și conturi scrise de fani în postări: nu au ce căuta într-un rezumat. */
export const scrub = (text: string) =>
  text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]')
    .replace(LINKS, '[link]')
    .replace(/(^|\s)@[\w.]+/g, '$1[cont]')
    // O dată calendaristică rămâne; un șir lung de cifre, oricum ar fi despărțit, e un telefon.
    .replace(NUMBERS, (found) => (ONLY_DATE.test(found) || found.replace(/\D/g, '').length < 9 ? found : '[telefon]'))
    .slice(0, 600);
