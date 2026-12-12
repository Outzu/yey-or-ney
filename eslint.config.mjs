import tseslint from 'typescript-eslint';

export default tseslint.config(...tseslint.configs.recommended, {
  // Browserul nu ajunge niciodată la date: codul din src/app vorbește doar cu /api.
  // Singura excepție este configurația care rulează exclusiv pe server.
  files: ['src/app/**/*.ts'],
  ignores: ['src/app/app.config.server.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      { patterns: [{ group: ['@/data/*', '@/server/*', '**/data/*', '**/server/*'], message: 'Doar serverul citește datele. Folosește /api.' }] },
    ],
  },
});
