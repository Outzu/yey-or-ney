import QRCode from 'qrcode';
import { allSales, onSale as isOnSale, saleFor } from '../published';
import type { OrderData, SaleData, SaleEvent, SalesReport } from '@/domain/api';
import { available, maxTickets, sweep } from '@/domain/sales';
import { findEvent, hasEnded } from '../catalog';
import { eventPhoto } from '../photos';
import type { Sales } from './service';
import type { Order } from './types';

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' });

async function saleEvent(slug: string): Promise<SaleEvent> {
  const { title, startDate, endDate, venue, city, fictional, published } = (await findEvent(slug))!;
  return { slug, title, startDate, endDate, venue, city, real: !fictional && !published, published: !!published, photo: eventPhoto(slug)?.src ?? null };
}

async function freshState(sales: Sales, slug: string) {
  const state = await sales.store.state(slug);
  sweep(saleFor(slug)!, state, Date.now());
  return state;
}

export async function saleData(sales: Sales, slug: string): Promise<SaleData | undefined> {
  if (!isOnSale(slug) || hasEnded((await findEvent(slug))!, new Date())) return undefined;
  const sale = saleFor(slug)!;
  const state = await freshState(sales, slug);
  return {
    event: await saleEvent(slug),
    waitingRoom: !!sale.waitingRoom,
    maxTickets: maxTickets(sale),
    opensAt: sale.opensAt && sale.opensAt > Date.now() ? new Date(sale.opensAt).toISOString() : null,
    rules: sale.rules ?? null,
    types: sale.types.map((type) => ({
      id: type.id, name: type.name, price: type.price, available: available(type, state), ...(type.details && { details: type.details }),
    })),
  };
}

/** Codul QR ca desen SVG: un singur atribut `d`, fără HTML de inserat în pagină. */
function qr(text: string): OrderData['tickets'][number]['qr'] {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  let path = '';
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
  }
  return { size: modules.size, path };
}

export async function orderData(sales: Sales, order: Order): Promise<OrderData> {
  const { types } = saleFor(order.slug)!;
  const name = (id: string) => types.find((type) => type.id === id)!.name;
  return {
    id: order.id,
    event: await saleEvent(order.slug),
    status: order.status === 'open' && order.payment?.kind === 'stripe' ? 'paying' : order.status,
    remaining: Math.max(0, order.until - Date.now()),
    lines: types
      .filter((type) => order.items[type.id])
      .map((type) => ({ type: type.id, name: type.name, price: type.price, quantity: order.items[type.id]! })),
    promo: order.promo ?? '',
    subtotal: order.subtotal,
    discount: order.discount,
    fee: order.fee ?? 0,
    total: order.total,
    payWith: sales.gateway ? 'stripe' : 'demo',
    method: order.payment?.kind ?? null,
    // Comenzile dinaintea formularului complet nu au toate câmpurile.
    contact: order.contact?.firstName ? order.contact : null,
    payUrl: order.payment?.kind === 'stripe' ? order.payment.url : null,
    tickets: (order.tickets ?? []).map(({ type, code }) => ({
      name: name(type), code, qr: qr(`yey:${code}`),
    })),
  };
}

/** Doar totaluri: fără nume, adrese sau alte date ale cumpărătorilor. */
export async function salesReports(sales: Sales, slugs: readonly string[]): Promise<SalesReport[]> {
  return Promise.all(
    allSales().filter(([slug]) => slugs.includes(slug)).map(async ([slug, sale]) => {
      const [state, orders] = await Promise.all([freshState(sales, slug), sales.store.paidFor(slug)]);
      // Comisionul rămâne la platformă.
      const net = (order: Order) => order.total - (order.fee ?? 0);
      const sum = (pick: (order: Order) => number) => orders.reduce((total, o) => total + pick(o), 0);
      const days = new Map<string, number>();
      for (const order of orders) {
        const day = DAY.format(order.paidAt);
        days.set(day, (days.get(day) ?? 0) + net(order));
      }
      return {
        event: await saleEvent(slug),
        orders: orders.length,
        gross: sum((order) => order.subtotal),
        discount: sum((order) => order.discount),
        net: sum(net),
        waiting: state.waiting.filter((entry) => !entry.id.startsWith('demo-')).length,
        types: sale.types.map((type) => {
          const sold = state.sold[type.id] ?? 0;
          const left = available(type, state);
          return {
            name: type.name, price: type.price, capacity: type.capacity,
            sold, held: type.capacity - sold - left, available: left,
          };
        }),
        promos: Object.entries(sale.promos).map(([code, promo]) => ({
          code, used: state.promoUsed[code] ?? 0, maxUses: promo.maxUses,
        })),
        days: [...days].sort(([a], [b]) => a.localeCompare(b)).slice(-14)
          .map(([day, net]) => ({ day, net })),
      };
    }),
  );
}
