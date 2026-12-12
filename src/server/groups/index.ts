import { accounts } from '../accounts';
import { env } from '../env';
import { FirestoreGroupStore } from './firestore';
import { MemoryGroupStore } from './memory';
import { Groups } from './service';

// Ca la conturi: API-ul și randarea au copii separate ale modulului, dar trebuie să vadă aceleași grupuri.
const shared = globalThis as { yeyGroups?: Groups };

/** undefined fără conturi: grupurile au nevoie de cineva care să le dețină. */
export function groups(): Groups | undefined {
  if (shared.yeyGroups) return shared.yeyGroups;
  const users = accounts();
  if (!users) return undefined;
  const store = env.localAccounts ? new MemoryGroupStore() : new FirestoreGroupStore();
  shared.yeyGroups = new Groups(store, (ids) => users.byIds(ids));
  return shared.yeyGroups;
}
