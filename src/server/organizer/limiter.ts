/**
 * Cel mult `max` încercări pe cheie într-un interval. Ține numărătoarea în memorie:
 * ajunge pentru un singur server; la mai multe instanțe trebuie mutată în bază (Pasul 9).
 */
export class Limiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  allow(key: string): boolean {
    const since = this.now() - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((time) => time > since);
    const allowed = recent.length < this.max;
    if (allowed) recent.push(this.now());
    this.hits.set(key, recent);
    // Cheile vin din afară, deci lista nu are voie să crească la nesfârșit.
    if (this.hits.size > 5000) {
      for (const [other, times] of this.hits) if (times.at(-1)! <= since) this.hits.delete(other);
    }
    return allowed;
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}

/**
 * Cheia de limitare a unei adrese. La IPv6 un abonat primește de obicei un /64 întreg, deci numărăm
 * prefixul: altfel ar avea câte o limită nouă pentru fiecare dintre miliardele lui de adrese.
 */
export function addressKey(ip: string | undefined): string {
  if (!ip) return 'necunoscut';
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (mapped) return mapped;
  if (!ip.includes(':')) return ip;
  const [head = '', tail] = ip.split('%')[0]!.toLowerCase().split('::');
  const first = head ? head.split(':') : [];
  const last = tail ? tail.split(':') : [];
  const groups = tail === undefined ? first : [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last];
  return `${groups.slice(0, 4).map((group) => (parseInt(group, 16) || 0).toString(16)).join(':')}::/64`;
}

/** Serverul are deja prea multe lucrări de același fel în așteptare. */
export class Busy extends Error {}

/** Cel mult `max` lucrări grele deodată și o coadă scurtă; peste ea refuzăm pe loc. */
export class Gate {
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly max: number, private readonly queue: number) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.active < this.max) this.active++;
    else if (this.waiting.length >= this.queue) throw new Busy();
    // Locul celui care termină trece direct la primul din coadă.
    else await new Promise<void>((resolve) => this.waiting.push(resolve));
    try {
      return await work();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }
}
