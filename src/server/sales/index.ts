import { env } from '../env';
import { feed } from '../feed';
import { Sales } from './service';
import { FirestoreSalesStore, MemorySalesStore } from './stores';
import { StripeGateway } from './stripe';

// Împărțite între API și randare, din același motiv ca la conturi.
const shared = globalThis as { yeySales?: Sales; yeyStripe?: StripeGateway };

/** undefined fără cheie Stripe: rămâne doar plata fictivă. */
export function stripe(): StripeGateway | undefined {
  const { key, webhookSecret } = env.stripe;
  if (!key) return undefined;
  return (shared.yeyStripe ??= new StripeGateway(key, env.publicUrl.origin, webhookSecret));
}

/** undefined când nu există conturi: biletele se cumpără doar autentificat. */
export function sales(): Sales | undefined {
  if (!env.localAccounts && !env.firebaseWebApiKey) return undefined;
  if (shared.yeySales) return shared.yeySales;
  shared.yeySales = new Sales(
    env.localAccounts ? new MemorySalesStore() : new FirestoreSalesStore(),
    stripe(),
  );
  // Codurile de reducere luate pe puncte în feed.
  shared.yeySales.rewards = {
    find: async (code, userId) => feed()?.rewardPromo(code, userId),
    redeem: async (code, orderId) => feed()?.useReward(code, orderId),
  };
  return shared.yeySales;
}
