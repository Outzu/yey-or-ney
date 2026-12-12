import { env } from '../env';
import { FirebaseAuth, FirestoreUserStore } from './firebase';
import { MemoryAuth, MemoryUserStore } from './memory';
import { Accounts } from './service';
import type { Provider } from './types';

// API-ul și randarea sunt pachete separate, fiecare cu propria copie a modulului. Conturile din
// memorie trebuie împărțite între ele; altfel, la reîncărcare, pagina ar arăta un vizitator.
const shared = globalThis as { yeyAccounts?: Accounts };

/** undefined când nu există chei Firebase: aplicația rulează doar cu fanii demo. */
export function accounts(): Accounts | undefined {
  if (shared.yeyAccounts) return shared.yeyAccounts;
  if (env.localAccounts) shared.yeyAccounts = new Accounts(new MemoryAuth(), new MemoryUserStore());
  else if (env.firebaseWebApiKey) {
    shared.yeyAccounts = new Accounts(
      new FirebaseAuth(env.firebaseWebApiKey, env.publicUrl.origin),
      new FirestoreUserStore(),
    );
  }
  return shared.yeyAccounts;
}

export function signInOptions(): (Provider | 'local')[] {
  if (env.localAccounts) return ['local'];
  if (!env.firebaseWebApiKey) return [];
  return (['google', 'spotify'] as const).filter((provider) => env[provider]);
}
