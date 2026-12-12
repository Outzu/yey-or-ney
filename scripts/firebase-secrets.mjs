// Trimite cheile din .env.local în Cloud Secret Manager, pentru App Hosting. Nu afișează nicio valoare.
// Rulare: node scripts/firebase-secrets.mjs   (după: npx firebase-tools login)
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const PROJECT = 'yeyney';
const BACKEND = 'yey-or-ney';
const names = [...readFileSync('apphosting.yaml', 'utf8').matchAll(/^\s+secret:\s*(\w+)/gm)].map((m) => m[1]);
const values = parseEnv(readFileSync('.env.local', 'utf8'));

const firebase = (args, input) =>
  spawnSync(`npx -y firebase-tools@latest ${args} --project ${PROJECT}`, {
    shell: true,
    input,
    stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'],
  }).status === 0;

const missing = names.filter((name) => !values[name]);
if (missing.length) {
  console.error(`Lipsesc din .env.local: ${missing.join(', ')}`);
  process.exit(1);
}

for (const name of names) {
  console.log(`\n${name}`);
  if (!firebase(`apphosting:secrets:set ${name} --force --data-file -`, values[name])) {
    console.error(`Nu am putut salva ${name}. Oprit aici; poți rula din nou.`);
    process.exit(1);
  }
}
if (!firebase(`apphosting:secrets:grantaccess ${names.join(',')} --backend ${BACKEND}`)) process.exit(1);
console.log('\nGata: toate secretele sunt salvate și aplicația are acces la ele.');
