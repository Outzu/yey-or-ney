import type { PhotoCredit } from './artist-photos';

const unsplash = (label: string, author: string, page: string): PhotoCredit & { label: string } => ({
  label,
  author,
  licence: 'Unsplash License',
  licenceUrl: 'https://unsplash.com/license',
  source: `https://unsplash.com/photos/${page}`,
});

/**
 * Pozele din postările demo, din public/feed, tăiate la 960 × 640. Sunt fotografii reale de pe Unsplash,
 * fără legătură cu evenimentele sau cu fanii inventați care „le-au postat”; pagina de credite o spune.
 */
export const FEED_PHOTOS = {
  tents: unsplash('corturi', 'Peyman Shojaei', 'a4YUkJF6mgk'),
  'food-truck': unsplash('coadă la mâncare', 'Malcolm Broström', 'cRe0r4Pv3vg'),
  mud: unsplash('gheată în noroi', 'Jake Warren', 'ZJeAc3e9mPs'),
  'night-road': unsplash('drum de noapte', 'Samuele Errico Piccarini', 'qAc3UNF8Hm4'),
  train: unsplash('fereastră de tren', 'Sebastian Enrique', 'xhHebwH-AiA'),
  'stage-lights': unsplash('lumini de scenă', 'Yvette de Wit', 'NYrVisodQ2M'),
  'crowd-field': unsplash('public cu confetti', 'Danny Howe', 'bn-D2bCvpik'),
  'bunk-beds': unsplash('paturi suprapuse', 'Marcus Loke', 'WQJvWU_HZFo'),
  traffic: unsplash('trafic', 'Kevin Grieve', 'k31z3VDAOFQ'),
  beach: unsplash('plajă la apus', 'Gian Porsius', 'JcnLRFpM4og'),
} as const satisfies Record<string, PhotoCredit & { label: string }>;

export type FeedPhoto = keyof typeof FEED_PHOTOS;
