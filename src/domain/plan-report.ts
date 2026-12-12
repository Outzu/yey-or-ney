import { budgetTotal, type DraftContent } from './organizer';
import { programDay, type ProgramSet } from './program';

/**
 * Cifrele din cardurile planului, calculate din plan, nu cerute modelului: locul fiecărui artist pe afiș,
 * cât se umple sala și ce rămâne după cheltuieli. Totul pornește de la estimarea de public, deci rămâne o estimare.
 */

export type Billing = 'headliner' | 'main' | 'support';

export interface LineupRow {
  set: ProgramSet;
  billing: Billing;
  /** A câta zi de festival, de la 1. */
  day: number;
}

export interface PlanReport {
  days: number;
  lineup: LineupRow[];
  /** Cât la sută din capacitate ocupă publicul estimat; null fără estimare sau fără capacitate. */
  fill: number | null;
  costs: number;
  /** Încasări din bilete la publicul estimat (cel mult capacitatea), în lei; null fără estimare. */
  tickets: number | null;
  result: number | null;
  /** Prețul de bilet la care încasările acoperă cheltuielile; null fără estimare. */
  breakEvenPrice: number | null;
}

const dayNumber = (first: string, day: string) => Math.round((Date.parse(`${day}T12:00Z`) - Date.parse(`${first}T12:00Z`)) / 86_400_000) + 1;

/**
 * În fiecare zi, cine închide cel mai târziu e capul de afiș. Cine închide o altă scenă
 * sau cântă chiar înaintea capului de afiș e artist principal. Restul deschid.
 */
export function billing(sets: readonly ProgramSet[]): Map<string, Billing> {
  const result = new Map<string, Billing>();
  const days = new Map<string, ProgramSet[]>();
  for (const set of sets) days.set(programDay(set), [...(days.get(programDay(set)) ?? []), set]);
  for (const day of days.values()) {
    const byEnd = [...day].sort((a, b) => b.end.localeCompare(a.end) || a.id.localeCompare(b.id));
    const head = byEnd[0]!;
    const lastOn = new Map<string, ProgramSet>();
    for (const set of byEnd) if (!lastOn.has(set.stage)) lastOn.set(set.stage, set);
    const before = byEnd.find((set) => set.stage === head.stage && set.id !== head.id);
    for (const set of day) {
      result.set(set.id, set.id === head.id ? 'headliner' : lastOn.get(set.stage) === set || set.id === before?.id ? 'main' : 'support');
    }
  }
  return result;
}

const ORDER: Record<Billing, number> = { headliner: 0, main: 1, support: 2 };

export function planReport(plan: DraftContent): PlanReport {
  const places = billing(plan.sets);
  const first = plan.sets.map(programDay).sort()[0] ?? plan.startDate;
  const lineup = plan.sets
    .map((set): LineupRow => ({ set, billing: places.get(set.id)!, day: dayNumber(first, programDay(set)) }))
    .sort((a, b) => a.day - b.day || ORDER[a.billing] - ORDER[b.billing] || b.set.end.localeCompare(a.set.end));
  const costs = budgetTotal(plan);
  const mid = plan.attendance?.mid;
  // Nu se pot vinde mai multe bilete decât locuri.
  const buyers = mid === undefined ? null : plan.capacity > 0 ? Math.min(mid, plan.capacity) : mid;
  const tickets = buyers === null ? null : buyers * plan.price;
  return {
    days: Math.max(1, ...lineup.map((row) => row.day)),
    lineup,
    fill: mid !== undefined && plan.capacity > 0 ? Math.round((mid / plan.capacity) * 100) : null,
    costs,
    tickets,
    result: tickets === null ? null : tickets - costs,
    breakEvenPrice: buyers ? Math.ceil(costs / buyers) : null,
  };
}

export type ReplyBlock =
  | { kind: 'p'; parts: ReplyPart[] }
  | { kind: 'ul' | 'ol'; items: ReplyPart[][] };
export interface ReplyPart { text: string; bold: boolean }

const parts = (line: string): ReplyPart[] =>
  line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((piece) =>
    piece.startsWith('**') && piece.endsWith('**') && piece.length > 4
      ? { text: piece.slice(2, -2), bold: true }
      : { text: piece.replace(/(^|\s)\*(?=\S)|(?<=\S)\*(\s|$)/g, '$1$2'), bold: false });

/** Răspunsul asistentului, împărțit în paragrafe și liste. Pagina îl afișează ca text, niciodată ca HTML. */
export function replyBlocks(text: string): ReplyBlock[] {
  const blocks: ReplyBlock[] = [];
  type List = Extract<ReplyBlock, { items: unknown }>;
  const last = (): List | undefined => {
    const block = blocks.at(-1);
    return block && block.kind !== 'p' && listOpen ? block : undefined;
  };
  let listOpen = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const item = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) {
      const kind = /^\d/.test(line) ? 'ol' : 'ul';
      let list = last();
      if (list?.kind !== kind) blocks.push((list = { kind, items: [] }));
      listOpen = true;
      list.items.push(parts(item[1]!));
      continue;
    }
    listOpen = false;
    if (line) blocks.push({ kind: 'p', parts: parts(line.replace(/^#+\s*/, '')) });
  }
  return blocks;
}
