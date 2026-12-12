import { accounts } from '../accounts';
import type { UserRecord } from '../accounts/types';
import { env } from '../env';
import { feed } from '../feed';
import { demoFeed } from '../feed/demo';
import { sales } from '../sales';
import { salesReports } from '../sales/views';
import { readCookie } from '../preferences';
import { gemini } from './gemini';
import { Organizers } from './service';
import { FirestoreOrganizerStore, MemoryOrganizerStore } from './stores';

// Ca la conturi: API-ul și randarea au copii separate ale modulului, dar văd aceiași organizatori.
const shared = globalThis as { yeyOrganizers?: Organizers };

/** Cookie httpOnly cu un cod aleator: ale cui sunt ciornele făcute din contul demo. */
export const VISITOR_COOKIE = 'organizer-visitor';

export function visitorOf(cookieHeader: string): string | undefined {
  const visitor = readCookie(cookieHeader, VISITOR_COOKIE);
  return visitor && /^[\w-]{32}$/.test(visitor) ? visitor : undefined;
}

/** Contul demo e folosit de oricine: nu cumpără, nu preia comenzi și nu i se leagă niciun serviciu. */
export const isDemoUser = async (user: UserRecord | undefined): Promise<boolean> =>
  !!user && !!(await organizers()?.of(user))?.demo;

/** undefined fără conturi. */
export function organizers(): Organizers | undefined {
  if (shared.yeyOrganizers) return shared.yeyOrganizers;
  const users = accounts();
  if (!users) return undefined;
  shared.yeyOrganizers = new Organizers(
    users,
    env.localAccounts ? new MemoryOrganizerStore() : new FirestoreOrganizerStore(),
    gemini(env.gemini.key, env.gemini.model),
    {
      feed: (slug) => (feed() ?? demoFeed()).view(undefined, slug),
      reports: async (slugs) => {
        const shop = sales();
        return shop ? salesReports(shop, slugs) : [];
      },
    },
  );
  return shared.yeyOrganizers;
}
