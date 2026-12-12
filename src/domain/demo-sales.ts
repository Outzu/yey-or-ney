import type { SalesReport } from './api';

/**
 * Vânzări inventate, puse peste comenzile demo adevărate doar în panoul contului demo, ca graficele să aibă ce arăta.
 * Aceleași la fiecare deschidere: pornesc din numele evenimentului. Stocul din magazin nu se schimbă.
 */

const DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Un număr între 0 și 1, mereu același pentru același text. */
function seed(text: string): number {
  let hash = 2166136261;
  for (const letter of text) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32;
}

/** `today` e ziua de azi („2026-12-12”); la un eveniment încheiat, vânzările se opresc în ziua lui. */
export function withDemoSales(report: SalesReport, today: string): SalesReport {
  const { slug, endDate } = report.event;
  const ended = endDate < today;
  // Evenimentele trecute s-au vândut aproape toate; cele viitoare sunt pe drum.
  const base = ended ? 0.78 + seed(slug) * 0.17 : 0.25 + seed(slug) * 0.45;
  const types = report.types.map((type, i) => {
    const sold = Math.floor(type.available * Math.min(0.95, base * (0.85 + seed(`${slug} ${i}`) * 0.3)));
    const held = ended ? 0 : Math.min(type.available - sold, Math.round(seed(`${slug} held ${i}`) * Math.min(8, type.capacity / 25)));
    return { ...type, sold: type.sold + sold, held: type.held + held, available: type.available - sold - held };
  });
  const added = types.map((type, i) => type.sold - report.types[i]!.sold);
  const tickets = added.reduce((sum, count) => sum + count, 0);
  if (tickets === 0) return report;
  const gross = types.reduce((sum, type, i) => sum + added[i]! * type.price, 0);

  // Codurile rămân sub limita lor; un cod folosit scade un bilet mediu cu 10%.
  let left = Math.floor(tickets / 12);
  let used = 0;
  const promos = report.promos.map((promo) => {
    const more = Math.min(left, Math.floor((promo.maxUses - promo.used) * 0.6));
    left -= more;
    used += more;
    return { ...promo, used: promo.used + more };
  });
  const discount = Math.round((used * gross) / tickets / 10);
  const net = gross - discount;

  // Ultimele 14 zile strâng o parte din net; restul s-a vândut mai devreme.
  const last = Date.parse(`${ended ? endDate : today}T00:00:00Z`);
  const days = new Map(report.days.map(({ day, net }) => [day, net]));
  const weights = Array.from({ length: DAYS }, (_, i) => 0.4 + seed(`${slug} zi ${i}`));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  for (const [i, weight] of weights.entries()) {
    const day = new Date(last - (DAYS - 1 - i) * DAY_MS).toISOString().slice(0, 10);
    days.set(day, (days.get(day) ?? 0) + Math.round((net * 0.6 * weight) / total / 100) * 100);
  }
  return {
    ...report,
    orders: report.orders + Math.ceil(tickets / 2.3),
    gross: report.gross + gross,
    discount: report.discount + discount,
    net: report.net + net,
    types,
    promos,
    days: [...days].sort(([a], [b]) => a.localeCompare(b)).slice(-DAYS).map(([day, net]) => ({ day, net })),
  };
}
