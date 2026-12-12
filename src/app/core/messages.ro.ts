import type { Genre } from '@/domain/types';

const plural = new Intl.PluralRules('ro');

const genres: Record<Genre, string> = {
  manele: 'manele', pop: 'pop', rock: 'rock', indie: 'indie', metal: 'metal',
  hiphop: 'hip-hop', trap: 'trap', edm: 'EDM', techno: 'techno', house: 'house',
  dnb: 'drum and bass', jazz: 'jazz', soul: 'soul', folk: 'folk',
};

export const ro = {
  nav: {
    home: 'Yey or Ney, pagina principală',
    language: 'Limba',
    listeningAs: 'Asculți ca',
    skip: 'Sari la conținut',
    failed: 'Nu am putut salva alegerea. Încearcă din nou.',
  },
  verdict: { go: 'Yey', maybe: 'Maybe', no: 'Ney' },
  forYou: {
    title: 'For You',
    goCount: (count: number, name: string) =>
      count === 0
        ? `Niciun eveniment nu e un Yey clar pentru ${name}.`
        : count === 1
          ? `Un eveniment e Yey pentru ${name}.`
          : `${count} ${plural.select(count) === 'few' ? '' : 'de '}evenimente sunt Yey pentru ${name}.`,
    all: 'Toate',
    onlyGo: 'Doar GO',
    filter: 'Filtru',
    view: 'Vizualizare',
    list: 'Listă',
    map: 'Hartă',
    empty: 'Niciun eveniment nu ajunge la 70% pentru gusturile astea.',
    showAll: 'Arată toate evenimentele',
    mapLabel: 'Harta evenimentelor',
    mapNote: 'Pozițiile sunt aproximative.',
  },
  event: {
    match: (score: number) => `Potrivire ${score}%`,
    fictional: 'Eveniment demo',
    fictionalNote: 'Evenimentul, locul și artiștii sunt inventați, pentru demonstrații.',
    from: (price: string) => `de la ${price}`,
    plusFees: '+ taxe',
    noPrice: 'Preț pe site',
    moreArtists: (count: number) => `și încă ${count}`,
    back: 'Înapoi la For You',
    addToCalendar: 'Adaugă în calendar',
    officialSite: 'Site oficial',
    lineup: 'Artiști',
    planTitle: 'Programul tău',
    planNote: 'Artiștii care ți se potrivesc cel mai bine, fără suprapuneri.',
    planEmpty: 'Niciun artist de aici nu ajunge la 40% pentru tine.',
    missed: 'Pierzi, pentru că se suprapun',
    clash: (artist: string) => `în același timp cu ${artist}`,
    fullSchedule: 'Tot programul',
    inPlan: 'În programul tău',
    noTimes: 'Orele nu au fost anunțate încă. Programul tău apare aici după ce le publică organizatorul.',
    partial: (date: string) =>
      `Line-up parțial, verificat pe ${date}. Prețurile și artiștii se pot schimba, verifică pe site-ul oficial.`,
    notFound: 'Nu am găsit pagina.',
    poster: (title: string) => `Afiș ${title}`,
  },
  reason: {
    frequent: (artist: string) => `Asculți frecvent ${artist}`,
    listed: (artist: string) => `${artist} e printre artiștii tăi`,
    similar: (artist: string, to: string) => `${artist} seamănă cu ${to}, pe care îl asculți`,
    genre: (genre: Genre) => `Asculți des ${genres[genre]}`,
    none: 'Departe de ce asculți de obicei',
  },
};

export type Messages = typeof ro;
