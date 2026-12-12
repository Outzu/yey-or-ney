import type { EventRecord, StageSet } from '@/domain/types';

/*
 * Festivaluri inventate, cu artiști inventați, pentru contul demo de organizator. Programele au intenționat
 * seturi cu același public în același timp, ca optimizatorul să aibă ce muta.
 */

type Slot = readonly [artistId: string, start: string, end: string];

/** Seturile unei scene într-o seară; orele de dinainte de prânz cad în ziua următoare. */
function stage(name: string, day: string, zone: string, slots: readonly Slot[]): StageSet[] {
  const next = new Date(Date.parse(`${day}T00:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const at = (time: string) => `${time < '12:00' ? next : day}T${time}:00${zone}`;
  return slots.map(([artistId, start, end]) => ({ artistId, stage: name, start: at(start), end: at(end) }));
}

const festival = (event: Omit<EventRecord, 'lineup' | 'fictional'>): EventRecord => ({
  ...event,
  lineup: [...new Set(event.sets.map((set) => set.artistId))].map((artistId) => ({ artistId })),
  fictional: true,
});

export const DEMO_FESTIVALS: readonly EventRecord[] = [
  // Deja trecut: are vânzări și recenzii demo pentru raportul de final.
  festival({
    slug: 'toamna-la-hala-2026',
    title: 'Toamna la Hală',
    startDate: '2026-10-17',
    endDate: '2026-10-17',
    venue: 'Hala Zero',
    city: 'Cluj-Napoca',
    lat: 46.7842,
    lng: 23.6135,
    price: { amount: 90, currency: 'RON' },
    sets: [
      ...stage('Hala', '2026-10-17', '+03:00', [
        ['frigiderul-rosu', '19:00', '20:00'], ['asfalt-3000', '20:15', '21:30'], ['tramvaiul-33', '21:45', '23:15'],
      ]),
      ...stage('Curte', '2026-10-17', '+03:00', [
        ['gogosar', '19:30', '20:30'], ['tutu-flow', '20:45', '21:45'], ['blocul-47', '22:00', '23:15'],
      ]),
    ],
  }),
  festival({
    slug: 'sapte-coline-fest-2027',
    title: 'Șapte Coline Fest',
    startDate: '2027-05-21',
    endDate: '2027-05-22',
    venue: 'Dealul Viilor',
    city: 'Iași',
    lat: 47.1812,
    lng: 27.5498,
    price: { amount: 220, currency: 'RON' },
    sets: [
      ...stage('Scena Mare', '2027-05-21', '+03:00', [
        ['frigiderul-rosu', '17:00', '18:00'], ['asfalt-3000', '18:15', '19:30'], ['gogosar', '19:45', '20:45'],
        ['doina-digitala', '21:00', '22:15'], ['tramvaiul-33', '22:30', '00:00'],
      ]),
      ...stage('Scena Livadă', '2027-05-21', '+03:00', [
        ['capsuni-pe-asfalt', '17:00', '18:00'], ['bormasina-de-duminica', '18:15', '19:15'], ['tutu-flow', '19:30', '20:45'],
        ['lia-neon', '21:00', '22:00'], ['blocul-47', '22:15', '23:30'],
      ]),
      ...stage('Cortul Electronic', '2027-05-21', '+03:00', [
        ['dj-muratura', '18:00', '19:30'], ['unda-verde-5', '19:45', '21:00'], ['disco-zacusca', '21:15', '22:45'],
        ['zgomot-de-fond-88', '23:00', '01:00'],
      ]),
      ...stage('Scena Mare', '2027-05-22', '+03:00', [
        ['motanul-acustic', '17:00', '18:00'], ['regina-shaorma', '18:15', '19:30'], ['trio-amurg', '19:45', '20:45'],
        ['fier-beton', '21:00', '22:15'], ['nelu-subsol', '22:30', '00:00'],
      ]),
      ...stage('Scena Livadă', '2027-05-22', '+03:00', [
        ['corul-blocului', '17:00', '18:00'], ['lautarii-de-pe-marte', '18:15', '19:30'], ['cvartetul-lift', '19:45', '20:45'],
        ['bormasina-de-duminica', '21:00', '22:00'], ['mc-covrig', '22:15', '23:30'],
      ]),
      ...stage('Cortul Electronic', '2027-05-22', '+03:00', [
        ['bunica-bass', '19:00', '20:30'], ['unda-verde-5', '20:45', '22:00'], ['ana-volt', '22:15', '23:45'],
        ['kabel-9', '00:00', '02:00'],
      ]),
    ],
  }),
  festival({
    slug: 'ponton-fest-2027',
    title: 'Ponton Fest',
    startDate: '2027-07-24',
    endDate: '2027-07-24',
    venue: 'Pontonul Vechi',
    city: 'Snagov',
    lat: 44.7102,
    lng: 26.1689,
    price: { amount: 150, currency: 'RON' },
    sets: [
      ...stage('Ponton', '2027-07-24', '+03:00', [
        ['lautarii-de-pe-marte', '18:00', '19:15'], ['tutu-flow', '19:30', '20:30'], ['doina-digitala', '20:45', '22:00'],
        ['nelu-subsol', '22:15', '00:00'],
      ]),
      ...stage('Pădure', '2027-07-24', '+03:00', [
        ['regina-shaorma', '18:00', '19:15'], ['gogosar', '19:30', '20:30'], ['lia-neon', '20:45', '22:00'],
        ['disco-zacusca', '22:15', '00:15'],
      ]),
      ...stage('Barca', '2027-07-24', '+03:00', [
        ['motanul-acustic', '18:30', '19:30'], ['sirena-din-pantelimon', '19:45', '20:45'], ['cvartetul-lift', '21:00', '22:00'],
        ['corul-blocului', '22:15', '23:15'],
      ]),
    ],
  }),
  festival({
    slug: 'curtea-fabricii-2027',
    title: 'Curtea Fabricii',
    startDate: '2027-08-14',
    endDate: '2027-08-14',
    venue: 'Fabrica de Nasturi',
    city: 'Sibiu',
    lat: 45.7926,
    lng: 24.1521,
    price: { amount: 110, currency: 'RON' },
    sets: [
      ...stage('Curte', '2027-08-14', '+03:00', [
        ['asfalt-3000', '18:00', '19:15'], ['bunica-bass', '19:30', '20:30'], ['fier-beton', '20:45', '22:00'],
        ['tramvaiul-33', '22:15', '23:45'],
      ]),
      ...stage('Etaj', '2027-08-14', '+03:00', [
        ['frigiderul-rosu', '18:00', '19:00'], ['unda-verde-5', '19:15', '20:30'], ['bormasina-de-duminica', '20:45', '21:45'],
        ['zgomot-de-fond-88', '22:00', '00:00'],
      ]),
    ],
  }),
];
