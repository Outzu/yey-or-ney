import { env } from '../env';
import { FirebaseAuth, FirestoreUserStore } from './firebase';
import { MemoryAuth, MemoryUserStore } from './memory';
import { Accounts } from './service';
import type { Provider } from './types';

let instance: Accounts | undefined;

/** undefined când nu există chei Firebase: aplicația rulează doar cu fanii demo. */
export function accounts(): Accounts | undefined {
  if (instance) return instance;
  if (env.localAccounts) instance = new Accounts(new MemoryAuth(), new MemoryUserStore());
  else if (env.firebaseWebApiKey) {
    instance = new Accounts(
      new FirebaseAuth(env.firebaseWebApiKey, env.publicUrl.origin),
      new FirestoreUserStore(),
    );
  }
  return instance;
}

export function signInOptions(): (Provider | 'local')[] {
  if (env.localAccounts) return ['local'];
  if (!env.firebaseWebApiKey) return [];
  return (['google', 'spotify'] as const).filter((provider) => env[provider]);
}
