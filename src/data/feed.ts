import type { CommentRecord, PostRecord } from '@/server/feed/types';

/**
 * Postări inventate ale fanilor demo, ca feed-ul să nu fie gol. Doar la evenimente inventate:
 * nu punem recenzii false în dreptul festivalurilor reale.
 */
const post = (
  id: string, slug: string, fan: string, createdAt: string, text: string, stars: number | null = null,
): PostRecord => ({ id: `demo-${id}`, slug, authorId: `demo:${fan}`, text, stars, likes: [], createdAt });

export const DEMO_POSTS: readonly PostRecord[] = [
  post('craciun-1', 'craciun-la-subsol', 'denis', '2026-12-06T01:40:00+02:00',
    'Nelu Subsol a cântat două ore fără pauză. Sala plină, sunet bun, merită fiecare leu.', 5),
  post('craciun-2', 'craciun-la-subsol', 'ilinca', '2026-12-06T11:15:00+02:00',
    'Am venit pentru prieteni, nu pentru manele, și tot m-am distrat. Coada la garderobă a fost lungă.', 3),
  post('craciun-3', 'craciun-la-subsol', 'tudor', '2026-12-06T13:05:00+02:00',
    'Crina Briliant a fost surpriza serii. Clubul e mic, deci vino devreme.', 4),
  post('subsol-1', 'manele-la-subsol', 'denis', '2026-12-10T19:20:00+02:00',
    'Am luat bilete pentru toată gașca. Cine mai vine la Subsol pe 13 februarie?'),
  post('hala-1', 'noapte-la-hala-zero', 'radu', '2026-12-09T22:10:00+02:00',
    'Kabel-9 la trei dimineața, în Hala Zero. Exact ce așteptam toată iarna.'),
  post('bega-1', 'neon-pe-bega', 'mara', '2026-12-08T17:45:00+02:00',
    'Două zile pe malul Begăi, cu scenă în aer liber. Bilet luat, rămâne doar să țină vremea.'),
  post('cartier-1', 'cartier-live', 'ilinca', '2026-12-07T12:30:00+02:00',
    'MC Covrig și Blocul 47 în aceeași seară la Iași. Merg cu frate-miu.'),
];

const comment = (id: string, postId: string, fan: string, createdAt: string, text: string): CommentRecord => ({
  id: `demo-${id}`, postId: `demo-${postId}`, authorId: `demo:${fan}`, text, createdAt,
});

export const DEMO_COMMENTS: readonly CommentRecord[] = [
  comment('c1', 'craciun-1', 'radu', '2026-12-06T09:00:00+02:00', 'Confirm, sunetul a fost peste așteptări.'),
  comment('c2', 'craciun-2', 'denis', '2026-12-06T11:40:00+02:00', 'Data viitoare te iau la Nelu din primul rând.'),
  comment('c3', 'subsol-1', 'tudor', '2026-12-10T20:05:00+02:00', 'Eu vin, dar doar dacă plecăm înainte de 2.'),
];
