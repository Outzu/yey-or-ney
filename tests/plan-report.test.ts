import { describe, expect, it } from 'vitest';
import { parseDraft, type DraftContent } from '@/domain/organizer';
import { billing, planReport, replyBlocks } from '@/domain/plan-report';
import { readPlan } from '@/server/organizer/plans';

const set = (id: string, stage: string, start: string, end: string) => ({ id, artistId: id, stage, start, end });
const plan = (extra: Partial<DraftContent> = {}): DraftContent => ({
  title: 'Seară', description: '', city: 'Cluj', venue: '', startDate: '2027-06-12', capacity: 1000, price: 100,
  sets: [], budget: [{ label: 'Artiști', amount: 50_000 }, { label: 'Loc', amount: 10_000 }], sponsors: [], tips: [], ...extra,
});

describe('cardurile planului', () => {
  it('pune pe afiș: capul închide ziua, principalii închid celelalte scene sau cântă înaintea lui', () => {
    const sets = [
      set('a', 'Mare', '2027-06-12T20:00', '2027-06-12T21:00'),
      set('b', 'Mare', '2027-06-12T21:15', '2027-06-12T22:15'),
      set('c', 'Mare', '2027-06-12T22:30', '2027-06-13T00:30'),
      set('d', 'Mică', '2027-06-12T20:00', '2027-06-12T21:00'),
      set('e', 'Mică', '2027-06-12T21:15', '2027-06-12T22:15'),
      // A doua zi își are capul ei de afiș, chiar dacă setul de noapte al primei zile trece de miezul nopții.
      set('f', 'Mare', '2027-06-13T21:00', '2027-06-13T22:00'),
    ];
    expect(Object.fromEntries(billing(sets))).toEqual({ a: 'support', b: 'main', c: 'headliner', d: 'support', e: 'main', f: 'headliner' });
    const report = planReport(plan({ sets }));
    expect(report.days).toBe(2);
    expect(report.lineup.map((row) => `${row.day}${row.set.id}`)).toEqual(['1c', '1b', '1e', '1a', '1d', '2f']);
  });

  it('calculează banii din estimarea de public, fără să vândă mai mult decât încape', () => {
    expect(planReport(plan({ attendance: { low: 600, mid: 800, high: 950 } }))).toMatchObject({
      fill: 80, costs: 60_000, tickets: 80_000, result: 20_000, breakEvenPrice: 75,
    });
    // Cererea peste capacitate se vede la umplere, dar încasările se opresc la numărul de locuri.
    expect(planReport(plan({ attendance: { low: 900, mid: 1500, high: 2000 } }))).toMatchObject({
      fill: 150, tickets: 100_000, result: 40_000, breakEvenPrice: 60,
    });
    expect(planReport(plan({ attendance: { low: 100, mid: 400, high: 500 } })).result).toBe(-20_000);
  });

  it('fără estimare nu inventează încasări', () => {
    expect(planReport(plan())).toMatchObject({ fill: null, tickets: null, result: null, breakEvenPrice: null, costs: 60_000 });
    expect(planReport(plan({ attendance: { low: 0, mid: 0, high: 0 } })).breakEvenPrice).toBeNull();
  });
});

describe('estimările din plan', () => {
  const ok = () => true;
  it('se păstrează doar întregi, în ordine și în limite', () => {
    const good = plan({ attendance: { low: 1, mid: 2, high: 3 }, prices: [{ label: 'Early bird', price: 80 }, { label: 'Standard', price: 100 }] });
    expect(parseDraft(good, ok)).toEqual(good);
    expect(parseDraft(plan(), ok)).toEqual(plan());
    for (const attendance of [{ low: 3, mid: 2, high: 4 }, { low: 1, mid: 2 }, { low: 1, mid: 2.5, high: 3 }, { low: -1, mid: 2, high: 3 }, { low: 1, mid: 2, high: 200_001 }, 'mulți']) {
      expect(parseDraft({ ...plan(), attendance }, ok)).toBe('invalid');
    }
    for (const prices of [[{ label: '', price: 1 }], [{ label: 'x'.repeat(31), price: 1 }], [{ label: 'A', price: 10_001 }], Array(4).fill({ label: 'A', price: 1 }), 'ieftin']) {
      expect(parseDraft({ ...plan(), prices }, ok)).toBe('invalid');
    }
    // O listă goală de trepte nu lasă un câmp gol în ciornă.
    expect(parseDraft({ ...plan(), prices: [] }, ok)).not.toHaveProperty('prices');
  });

  it('ce vine de la model e pus în ordine sau lăsat deoparte', () => {
    const json = {
      title: 'Rock', description: '', city: 'Cluj', venue: '', startDate: '2027-05-15', startTime: '20:00', capacity: 800, price: 90,
      lineup: [{ artistId: 'coma', day: 1, stage: 'Mare', minutes: 60 }], budget: [], sponsors: [], tips: [],
      attendance: { low: 700, mid: 500, high: 600.4 },
      prices: [{ label: 'La intrare', price: 120 }, { label: 'Early bird', price: 70 }, { label: '', price: 5 }, { label: 'Standard', price: 90 }, { label: 'VIP', price: 300 }],
    };
    const draft = readPlan(json, '2026-12-12', ok)!;
    expect(draft.attendance).toEqual({ low: 500, mid: 600, high: 700 });
    // Cel mult trei trepte, din primele trei primite, de la cea mai ieftină; cea fără nume cade.
    expect(draft.prices).toEqual([{ label: 'Early bird', price: 70 }, { label: 'La intrare', price: 120 }]);
    expect(parseDraft(draft, ok)).toEqual(draft);

    const without = readPlan({ ...json, attendance: { low: 'x' }, prices: 'nu' }, '2026-12-12', ok)!;
    expect(without).not.toHaveProperty('attendance');
    expect(without).not.toHaveProperty('prices');
    // La o modificare fără estimare nouă rămâne cea veche.
    expect(readPlan({ ...json, attendance: null, prices: null }, '2026-12-12', ok, draft)).toMatchObject({ attendance: draft.attendance, prices: draft.prices });
  });
});

describe('răspunsul asistentului', () => {
  it('devine paragrafe, liste și text îngroșat, fără HTML', () => {
    expect(replyBlocks('Am pus **Coma** cap de afiș.\n\n- **Preț:** 90 lei\n- Sală de 800\n1. Unu\n2) Doi\n## Titlu\n<b>nu</b> *așa*')).toEqual([
      { kind: 'p', parts: [{ text: 'Am pus ', bold: false }, { text: 'Coma', bold: true }, { text: ' cap de afiș.', bold: false }] },
      { kind: 'ul', items: [[{ text: 'Preț:', bold: true }, { text: ' 90 lei', bold: false }], [{ text: 'Sală de 800', bold: false }]] },
      { kind: 'ol', items: [[{ text: 'Unu', bold: false }], [{ text: 'Doi', bold: false }]] },
      { kind: 'p', parts: [{ text: 'Titlu', bold: false }] },
      { kind: 'p', parts: [{ text: '<b>nu</b> așa', bold: false }] },
    ]);
    expect(replyBlocks('')).toEqual([]);
  });
});
