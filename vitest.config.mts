import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['tests/**/*.test.ts'],
    // Testele nu ating Firebase, Stripe sau Gemini, chiar dacă există .env.local.
    env: { FIREBASE_WEB_API_KEY: '', GOOGLE_APPLICATION_CREDENTIALS: '', STRIPE_SECRET_KEY: '', GEMINI_API_KEY: '', LOCAL_ACCOUNTS: '' },
  },
});
