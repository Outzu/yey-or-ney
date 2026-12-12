import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { Gate } from './limiter';

/** Parametrii recomandați de OWASP pentru scrypt: 32 MB și trei treceri. Stau în hash, ca să poată crește. */
const COST = { N: 2 ** 15, r: 8, p: 3 };
const KEY_BYTES = 32;

/**
 * Fiecare calcul ține 32 MB și un fir din cele patru ale lui Node. Fără o limită, câteva zeci de cereri
 * simultane ar opri tot serverul; peste coadă, cererea e refuzată (Busy) și omul încearcă din nou.
 */
const gate = new Gate(3, 24);

const derive = (password: string, salt: Buffer, { N, r, p }: typeof COST) =>
  gate.run(() => new Promise<Buffer>((resolve, reject) => {
    // Același caracter scris în două feluri Unicode trebuie să dea aceeași parolă.
    scrypt(password.normalize('NFKC'), salt, KEY_BYTES, { N, r, p, maxmem: 256 * N * r }, (error, key) =>
      error ? reject(error) : resolve(key));
  }));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

/** Pentru adrese necunoscute: aceeași muncă, ca timpul de răspuns să nu arate că adresa lipsește. */
const NOBODY = `scrypt$${COST.N}$${COST.r}$${COST.p}$${Buffer.alloc(16).toString('base64url')}$${Buffer.alloc(KEY_BYTES).toString('base64url')}`;

export async function verifyPassword(password: string, saved: string | undefined): Promise<boolean> {
  // Un hash lipsă sau stricat (contul demo nu are parolă salvată) se poartă ca o adresă necunoscută.
  const known = saved !== undefined && /^scrypt\$\d+\$\d+\$\d+\$[\w-]+\$[\w-]+$/.test(saved);
  const [, N, r, p, salt, key] = (known ? saved : NOBODY).split('$');
  const expected = Buffer.from(key!, 'base64url');
  const actual = await derive(password, Buffer.from(salt!, 'base64url'), { N: Number(N), r: Number(r), p: Number(p) });
  return actual.length === expected.length && timingSafeEqual(actual, expected) && known;
}
