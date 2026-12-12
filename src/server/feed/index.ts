import { accounts } from '../accounts';
import { env } from '../env';
import { sales } from '../sales';
import { FirestoreFeedStore } from './firestore';
import { MemoryFeedStore } from './memory';
import { Feed } from './service';

// Ca la conturi: API-ul și randarea au copii separate ale modulului, dar văd același feed.
const shared = globalThis as { yeyFeed?: Feed };

/** undefined fără conturi: postările au nevoie de autori și de bilete. */
export function feed(): Feed | undefined {
  if (shared.yeyFeed) return shared.yeyFeed;
  const users = accounts();
  const shop = sales();
  if (!users || !shop) return undefined;
  shared.yeyFeed = new Feed(
    env.localAccounts ? new MemoryFeedStore() : new FirestoreFeedStore(),
    (ids) => users.byIds(ids),
    // Verificarea biletului se face aici, din comenzile plătite, nu din ce trimite browserul.
    async (userId) => [...new Set((await shop.tickets(userId)).map((order) => order.slug))],
  );
  return shared.yeyFeed;
}
