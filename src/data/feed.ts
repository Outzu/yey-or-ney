import type { CommentRecord, PostRecord } from '@/server/feed/types';

/**
 * Postări inventate ale fanilor demo, ca feed-ul să nu fie gol și ca raportul de final al organizatorului
 * demo să aibă din ce se scrie. Apar cu eticheta „demo”. La evenimentele reale vorbesc doar despre organizare
 * (cozi, sunet, transport), niciodată despre ce a făcut un artist anume: nu punem vorbe în dreptul nimănui.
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
  post('toamna-1', 'toamna-la-hala-2026', 'tudor', '2026-10-18T10:30:00+03:00',
    'Tramvaiul 33 a închis seara perfect. Sunetul din Hală a fost cel mai bun de anul ăsta.', 5),
  post('toamna-2', 'toamna-la-hala-2026', 'ilinca', '2026-10-18T11:10:00+03:00',
    'Țuțu Flow și Asfalt Fierbinte 3000 au cântat în același timp și am prins doar jumătate din fiecare.', 3),
  post('toamna-3', 'toamna-la-hala-2026', 'denis', '2026-10-18T12:40:00+03:00',
    'În curte a fost frig și nu era niciun loc acoperit. Blocul 47 a meritat totuși.', 4),
  post('toamna-4', 'toamna-la-hala-2026', 'mara', '2026-10-18T15:05:00+03:00',
    'Două toalete pentru toată curtea. Coada a trecut de douăzeci de minute la pauză.', 2),
  post('toamna-5', 'toamna-la-hala-2026', 'radu', '2026-10-18T19:25:00+03:00',
    'Intrare rapidă, program respectat la minut, bere la preț normal. Vin și la primăvară.', 5),
  post('beach-1', 'beach-please-2026', 'denis', '2026-07-12T12:10:00+03:00',
    'Patru zile pe plajă cu gașca. Sunetul s-a auzit bine și din spate, dar la intrare am stat aproape o oră în prima seară.', 4),
  post('beach-2', 'beach-please-2026', 'ilinca', '2026-07-12T15:30:00+03:00',
    'Prea multă lume pentru câte toalete și puncte de apă erau. Plata cu brățara a mers repede, asta mi-a plăcut.', 3),
  post('beach-3', 'beach-please-2026', 'radu', '2026-07-13T10:05:00+03:00',
    'Scenele sunt aproape una de alta, deci prinzi multe seturi. Transportul înapoi spre gară, noaptea, a fost un haos.', 4),
  post('castle-1', 'electric-castle-2026', 'ilinca', '2026-07-19T11:20:00+03:00',
    'Cel mai bine organizat festival la care am fost anul ăsta: hartă clară, program respectat la minut, multe locuri de stat jos.', 5),
  post('castle-2', 'electric-castle-2026', 'tudor', '2026-07-19T13:45:00+03:00',
    'După ploaie, noroiul de la scena mare a fost greu de trecut. Voluntarii au fost de mare ajutor.', 4),
  post('castle-3', 'electric-castle-2026', 'mara', '2026-07-20T09:15:00+03:00',
    'Mâncarea e scumpă și cozile la autobuzele spre Cluj au trecut de o oră după ultimul concert.', 3),
  post('nebula-1', 'nibiru-nebula-x-2026', 'radu', '2026-07-26T14:00:00+03:00',
    'Sistem de sunet impecabil și lumini pe măsură. Am dansat până dimineața fără să simt că e aglomerat.', 5),
  post('nebula-2', 'nibiru-nebula-x-2026', 'mara', '2026-07-26T16:40:00+03:00',
    'Frumos, dar apa a fost scumpă și la bar se stătea mult. Ar ajuta încă un bar lângă scena mică.', 3),
  post('nebula-3', 'nibiru-nebula-x-2026', 'denis', '2026-07-27T10:30:00+03:00',
    'Nu e genul meu, am venit cu prietenii. Intrarea a mers repede și paza a fost politicoasă.', 4),
  post('quantic-1', 'subcarpati-quantic-2026', 'ilinca', '2026-12-04T10:10:00+02:00',
    'Sală plină și public care a cântat tot. Garderoba a fost prea mică pentru câtă lume a venit în haine de iarnă.', 4),
  post('quantic-2', 'subcarpati-quantic-2026', 'denis', '2026-12-04T12:25:00+02:00',
    'Sunetul a fost bun lângă pupitru, mai slab pe margini. A început cu 40 de minute întârziere.', 3),
  post('quantic-3', 'subcarpati-quantic-2026', 'mara', '2026-12-04T18:00:00+02:00',
    'Atmosferă caldă, personal amabil la intrare. Aș veni din nou.', 5),
  post('farul-1', 'farul-fcsb-2026-12-04', 'tudor', '2026-12-05T09:30:00+02:00',
    'Acces rapid pe la porți și locuri ușor de găsit. A fost frig, iar la ceai s-a stat toată pauza.', 4),
  post('farul-2', 'farul-fcsb-2026-12-04', 'denis', '2026-12-05T11:00:00+02:00',
    'Parcarea s-a umplut cu o oră înainte și nu a îndrumat nimeni mașinile. În stadion, totul în regulă.', 3),
  post('kade-1', 'kadebostany-quantic-2026', 'mara', '2026-12-09T10:20:00+02:00',
    'Seară foarte bună, sunet curat și lumini frumoase. Intrarea a mers repede.', 5),
  post('kade-2', 'kadebostany-quantic-2026', 'ilinca', '2026-12-09T12:45:00+02:00',
    'Mi-a plăcut, dar din spatele sălii nu se vedea scena. Un ecran lateral ar fi ajutat.', 4),
  post('kade-3', 'kadebostany-quantic-2026', 'radu', '2026-12-09T19:05:00+02:00',
    'Am ajuns la ora de pe bilet și am așteptat o oră până a început. Barul a rămas fără apă plată.', 3),
  post('subsol-1', 'manele-la-subsol', 'denis', '2026-12-10T19:20:00+02:00',
    'Am luat bilete pentru toată gașca. Cine mai vine la Subsol pe 13 februarie?'),
  post('hala-1', 'noapte-la-hala-zero', 'radu', '2026-12-09T22:10:00+02:00',
    'Kabel-9 la trei dimineața, în Hala Zero. Exact ce așteptam toată iarna.'),
  post('bega-1', 'neon-pe-bega', 'mara', '2026-12-08T17:45:00+02:00',
    'Două zile pe malul Begăi, cu scenă în aer liber. Bilet luat, rămâne doar să țină vremea.'),
  post('coline-1', 'sapte-coline-fest-2027', 'ilinca', '2026-12-11T18:15:00+02:00',
    'Frigiderul Roșu și Căpșuni pe Asfalt la aceeași oră, pe scene diferite. Pe cine alegeți?'),
  post('ponton-1', 'ponton-fest-2027', 'denis', '2026-12-10T21:30:00+02:00',
    'Nelu pe ponton, la Snagov, în iulie. Cine vine cu mașina din București?'),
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
