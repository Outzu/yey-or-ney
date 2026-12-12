// .env.local există doar pe calculatorul de dezvoltare; în producție vin din App Hosting.
try {
  process.loadEnvFile('.env.local');
} catch {
  // Fără fișier, aplicația merge cu fanii demo și fără conturi.
}

const read = (name: string) => process.env[name] || undefined;

const pair = (id?: string, secret?: string) => (id && secret ? { id, secret } : undefined);

export const env = {
  production: process.env['NODE_ENV'] === 'production',
  /** Originea publică. Spotify nu acceptă „localhost”, doar 127.0.0.1. */
  publicUrl: new URL(read('PUBLIC_URL') ?? 'http://127.0.0.1:4000'),
  firebaseWebApiKey: read('FIREBASE_WEB_API_KEY'),
  serviceAccountFile: read('GOOGLE_APPLICATION_CREDENTIALS'),
  google: pair(read('GOOGLE_CLIENT_ID'), read('GOOGLE_CLIENT_SECRET')),
  spotify: pair(read('SPOTIFY_CLIENT_ID'), read('SPOTIFY_CLIENT_SECRET')),
  stripe: { key: read('STRIPE_SECRET_KEY'), webhookSecret: read('STRIPE_WEBHOOK_SECRET') },
  /** Uneltele organizatorului. Fără cheie, rămâne doar optimizarea făcută de algoritmul nostru. */
  gemini: { key: read('GEMINI_API_KEY'), model: read('GEMINI_MODEL') ?? 'gemini-4-hydrogen' },
  /**
   * Câte proxy-uri de încredere stau în fața serverului (0 local). De el depinde adresa pe care se numără
   * limitele: prea mic și toți vizitatorii par unul singur, prea mare și oricine își poate inventa adresa.
   */
  trustProxy: Math.min(5, Math.max(0, Math.trunc(Number(read('TRUST_PROXY') ?? 0)) || 0)),
  /** Conturi în memorie, fără parolă, ca proiectul să poată fi încercat fără Firebase. */
  localAccounts: read('LOCAL_ACCOUNTS') === '1',
};

// Toate biletele de acum sunt la evenimente inventate, deci nimeni nu are voie să plătească bani adevărați.
if (env.stripe.key && !/^(sk|rk)_test_/.test(env.stripe.key)) {
  throw new Error('STRIPE_SECRET_KEY trebuie să fie o cheie de test (sk_test_ sau rk_test_).');
}

if (env.production && env.localAccounts) {
  throw new Error('LOCAL_ACCOUNTS nu are voie să fie pornit în producție.');
}
