import { initializeFirestore, type Firestore, type Query } from 'firebase-admin/firestore';
import { emptyState, type SaleState } from '@/domain/sales';
import { firebaseApp } from '../accounts/firebase';
import type { Order, SalesStore } from './types';

export class MemorySalesStore implements SalesStore {
  private readonly states = new Map<string, SaleState>();
  private readonly orders = new Map<string, Order>();

  // Fără await între citire și scriere, deci tranzacțiile rulează pe rând.
  async transact<T>(
    slug: string,
    orderId: string | undefined,
    change: (state: SaleState, order: Order | undefined) => { result: T; order?: Order },
  ) {
    const state = structuredClone(this.states.get(slug) ?? emptyState());
    const order = orderId ? structuredClone(this.orders.get(orderId)) : undefined;
    const changed = change(state, order);
    this.states.set(slug, state);
    if (changed.order) this.orders.set(changed.order.id, structuredClone(changed.order));
    return changed.result;
  }
  async state(slug: string) {
    return structuredClone(this.states.get(slug) ?? emptyState());
  }
  async order(id: string) {
    return structuredClone(this.orders.get(id));
  }
  private list(keep: (order: Order) => boolean) {
    return [...this.orders.values()].filter(keep).map((order) => structuredClone(order));
  }
  async byUser(userId: string) {
    return this.list((order) => order.userId === userId);
  }
  async paidFor(slug: string) {
    return this.list((order) => order.slug === slug && order.status === 'paid');
  }
  async open() {
    return this.list((order) => order.status === 'open');
  }
}

/**
 * Toată starea unei vânzări stă într-un singur document, de aceea stocul nu poate fi depășit.
 * Prețul: cam o scriere pe secundă pentru fiecare eveniment, suficient pentru prototip.
 */
export class FirestoreSalesStore implements SalesStore {
  private readonly db: Firestore = initializeFirestore(firebaseApp(), { preferRest: true });
  private readonly sales = this.db.collection('sales');
  private readonly orders = this.db.collection('orders');

  async transact<T>(
    slug: string,
    orderId: string | undefined,
    change: (state: SaleState, order: Order | undefined) => { result: T; order?: Order },
  ) {
    const saleRef = this.sales.doc(slug);
    return this.db.runTransaction(
      async (tx) => {
        const [sale, saved] = await Promise.all([
          tx.get(saleRef),
          orderId ? tx.get(this.orders.doc(orderId)) : undefined,
        ]);
        const state = (sale.data() as SaleState | undefined) ?? emptyState();
        const { result, order } = change(state, saved?.data() as Order | undefined);
        tx.set(saleRef, state);
        if (order) tx.set(this.orders.doc(order.id), order);
        return result;
      },
      { maxAttempts: 10 },
    );
  }
  async state(slug: string) {
    return ((await this.sales.doc(slug).get()).data() as SaleState | undefined) ?? emptyState();
  }
  async order(id: string) {
    return (await this.orders.doc(id).get()).data() as Order | undefined;
  }
  private async list(query: Query) {
    return (await query.get()).docs.map((doc) => doc.data() as Order);
  }
  byUser(userId: string) {
    return this.list(this.orders.where('userId', '==', userId));
  }
  async paidFor(slug: string) {
    return (await this.list(this.orders.where('slug', '==', slug))).filter((o) => o.status === 'paid');
  }
  open() {
    return this.list(this.orders.where('status', '==', 'open'));
  }
}
