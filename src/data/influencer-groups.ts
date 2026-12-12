import type { Translated } from '@/domain/api';
import type { Taste } from '@/domain/types';

export interface InfluencerGroup {
  id: string;
  name: string;
  influencer: { name: string; handle: string; photo: string };
  description: Translated;
  /** Câți membri simulăm; oamenii care intră cu adevărat se adaugă peste. */
  simulatedMembers: number;
  /** Gustul de ansamblu al membrilor simulați. */
  taste: Taste;
  /** Evenimentele la care merge influencerul. */
  going: string[];
  posts: {
    fan: string;
    date: string;
    event?: string;
    text: Translated;
    likes: number;
    comments?: { fan: string; text: Translated }[];
  }[];
}

/**
 * Grupuri demonstrative. Influencerii sunt inventați: nu punem cuvinte sau grupuri
 * false pe seama unor oameni reali. Autorii postărilor sunt fanii demo.
 */
export const INFLUENCER_GROUPS: readonly InfluencerGroup[] = [
  {
    id: 'gasca-dariei',
    name: 'Gașca Dariei',
    influencer: { name: 'Daria Pe Drum', handle: 'daria.pe.drum', photo: 'daria' },
    description: {
      ro: 'Festivaluri cu cortul, trap și drumuri lungi. Cine merge, cu ce mașină și cine aduce boxa.',
      en: 'Festivals with a tent, trap and long drives. Who is going, in which car, and who brings the speaker.',
    },
    simulatedMembers: 8214,
    taste: {
      'travis-scott': 1, ian: 0.9, azteca: 0.8, 'playboi-carti': 0.7, yeat: 0.5, inna: 0.5, 'grasu-xxl': 0.4, babasha: 0.3,
    },
    going: ['beach-please-2027', 'untold-2027'],
    posts: [
      {
        fan: 'denis', date: '2026-12-11', event: 'beach-please-2027',
        text: {
          ro: 'Plecăm din Ploiești cu două mașini și mai avem trei locuri. Cine vine?',
          en: 'We are leaving from Ploiești with two cars and have three seats left. Who is in?',
        },
        likes: 14,
        comments: [
          { fan: 'tudor', text: { ro: 'Eu vin, dacă rămâne loc și pentru cort.', en: 'I am in, if there is room for a tent.' } },
          { fan: 'mara', text: { ro: 'Un loc și pentru mine, vă rog.', en: 'One seat for me too, please.' } },
        ],
      },
      {
        fan: 'ilinca', date: '2026-12-09', event: 'untold-2027',
        text: {
          ro: 'Caut pe cineva de împărțit cazarea în Cluj. Dorm puțin, promit.',
          en: 'Looking for someone to share a place in Cluj. I sleep very little, promise.',
        },
        likes: 6,
        comments: [
          { fan: 'mara', text: { ro: 'Și eu caut. Vorbim după ce îmi iau bilet.', en: 'I am looking too. Let us talk once I have my ticket.' } },
        ],
      },
      {
        fan: 'mara', date: '2026-12-06',
        text: {
          ro: 'Facem un playlist pentru drum? Eu încep cu ceva liniștit, pentru echilibru.',
          en: 'Shall we make a playlist for the road? I will start with something calm, for balance.',
        },
        likes: 9,
      },
    ],
  },
  {
    id: 'subsolul-lui-vlad',
    name: 'Subsolul lui Vlad',
    influencer: { name: 'Vlad Subsol', handle: 'vlad.subsol', photo: 'vlad' },
    description: {
      ro: 'Techno, săli mici și nopți lungi. Ne vedem în fața boxei din stânga.',
      en: 'Techno, small rooms and long nights. Meet us in front of the left speaker.',
    },
    simulatedMembers: 5630,
    taste: {
      'charlotte-de-witte': 1, 'boris-brejcha': 0.9, 'amelie-lens': 0.9, 'holy-priest': 0.6, noisia: 0.4, 'padre-guilherme': 0.4,
    },
    going: ['noapte-la-hala-zero', 'neon-pe-bega'],
    posts: [
      {
        fan: 'radu', date: '2026-12-10', event: 'noapte-la-hala-zero',
        text: {
          ro: 'Dopurile de urechi nu sunt opționale, oameni buni. Vă zic din experiență.',
          en: 'Earplugs are not optional, good people. Speaking from experience.',
        },
        likes: 21,
        comments: [
          { fan: 'denis', text: { ro: 'Confirm. Am aflat pe pielea mea.', en: 'Confirmed. I learned the hard way.' } },
        ],
      },
      {
        fan: 'denis', date: '2026-12-07', event: 'neon-pe-bega',
        text: {
          ro: 'Mergem cu trenul până la Timișoara? E mai ieftin și doarme toată lumea la întoarcere.',
          en: 'Shall we take the train to Timișoara? It is cheaper and everyone can sleep on the way back.',
        },
        likes: 11,
        comments: [
          { fan: 'radu', text: { ro: 'Da, dar cineva rămâne treaz pentru stație.', en: 'Yes, but someone stays awake for our stop.' } },
        ],
      },
    ],
  },
  {
    id: 'rock-cu-matei',
    name: 'Rock cu Matei',
    influencer: { name: 'Matei Distors', handle: 'matei.distors', photo: 'matei' },
    description: {
      ro: 'Chitare, tricouri negre și păreri despre fiecare solo. Începătorii sunt bineveniți.',
      en: 'Guitars, black T-shirts and opinions about every solo. Beginners welcome.',
    },
    simulatedMembers: 3187,
    taste: {
      metallica: 1, korn: 0.8, 'linkin-park': 0.8, coma: 0.7, alternosfera: 0.6, 'guns-n-roses': 0.6, 'arctic-monkeys': 0.5, 'vita-de-vie': 0.4,
    },
    going: ['rockstadt-fest-2027', 'electric-castle-2027'],
    posts: [
      {
        fan: 'tudor', date: '2026-12-11', event: 'rockstadt-fest-2027',
        text: {
          ro: 'Prima dată la Rockstadt. Ce iau cu mine în afară de tricouri negre?',
          en: 'First time at Rockstadt. What do I pack besides black T-shirts?',
        },
        likes: 17,
        comments: [
          { fan: 'radu', text: { ro: 'Cizme de cauciuc. Mulțumești mai târziu.', en: 'Rubber boots. You can thank me later.' } },
          { fan: 'ilinca', text: { ro: 'Și o pelerină de ploaie. Neagră, evident.', en: 'And a raincoat. Black, obviously.' } },
        ],
      },
      {
        fan: 'ilinca', date: '2026-12-08',
        text: {
          ro: 'Vă rog să recunoașteți că și indie e rock. Măcar un pic.',
          en: 'Please admit that indie is rock too. At least a little.',
        },
        likes: 8,
        comments: [
          { fan: 'tudor', text: { ro: 'Un pic. Dar nu spune nimănui.', en: 'A little. But do not tell anyone.' } },
        ],
      },
    ],
  },
];
