import type { Genre } from '@/domain/types';

const plural = new Intl.PluralRules('ro');

const genres: Record<Genre, string> = {
  manele: 'manele', pop: 'pop', rock: 'rock', indie: 'indie', metal: 'metal',
  hiphop: 'hip-hop', trap: 'trap', edm: 'EDM', techno: 'techno', house: 'house',
  dnb: 'drum and bass', jazz: 'jazz', soul: 'soul', folk: 'folk',
};

const artistCount = (count: number) =>
  `${count} ${plural.select(count) === 'few' ? '' : 'de '}artiști`;

export const ro = {
  nav: {
    home: 'Yey or Ney, pagina principală',
    language: 'Limba',
    listeningAs: 'Asculți ca',
    skip: 'Sari la conținut',
    failed: 'Nu am putut salva alegerea. Încearcă din nou.',
    signIn: 'Intră în cont',
    account: (name: string) => `Contul tău, ${name}`,
  },
  genres,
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
    noTaste: 'Alege câțiva artiști care îți plac și calculăm scorurile pentru tine.',
    chooseArtists: 'Alege artiștii',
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
  account: {
    title: 'Contul tău',
    signInTitle: 'Intră în cont',
    signInNote: 'Scorurile vor fi calculate după muzica ta, nu după un fan demo.',
    google: 'Continuă cu Google',
    spotify: 'Continuă cu Spotify',
    local: 'Cont local de test',
    unavailable: 'Conturile nu sunt pornite pe acest server.',
    errors: {
      anulat: 'Autentificarea a fost anulată sau a expirat. Încearcă din nou.',
      'alt-cont': 'Serviciul acesta este deja legat de alt cont.',
      esuat: 'Autentificarea nu a reușit. Încearcă din nou.',
    } as Record<string, string>,
    music: 'Muzica ta',
    noMusic: 'Nu ai ales încă niciun artist.',
    editMusic: 'Schimbă artiștii',
    takeout: 'Importă din YouTube Music',
    takeoutNote: 'În Google Takeout bifează YouTube și YouTube Music, iar la istoric alege formatul JSON. Încarcă aici watch-history.json. Fișierul rămâne pe dispozitivul tău; trimitem doar numele artiștilor și de câte ori i-ai ascultat.',
    takeoutFound: (count: number) =>
      count === 0
        ? 'Niciun artist din istoric nu e încă în catalogul nostru.'
        : count === 1
          ? 'Am găsit un artist din catalog.'
          : `Am găsit ${artistCount(count)} din catalog.`,
    takeoutBad: 'Fișierul nu pare să fie watch-history.json în format JSON.',
    services: 'Conturi conectate',
    link: (service: string) => `Conectează ${service}`,
    unlink: (service: string) => `Deconectează ${service}`,
    lastLink: 'Conectează alt serviciu înainte să îl deconectezi pe acesta.',
    spotifyNote: 'Spotify e folosit doar pentru autentificare. Nu citim ce asculți acolo.',
    privacy: 'Confidențialitate',
    name: 'Nume afișat',
    save: 'Salvează',
    isPublic: 'Profil public',
    isPublicNote: 'Oricine are linkul îți vede numele și ce alegi mai jos.',
    showArtists: 'Arată artiștii preferați',
    showEvents: 'Arată evenimentele la care am participat',
    viewProfile: 'Vezi profilul public',
    signOut: 'Ieși din cont',
    signOutNote: 'Te deconectează de pe toate dispozitivele.',
    delete: 'Șterge contul',
    deleteNote: 'Se șterg definitiv gusturile, profilul și conturile conectate. Nu se pot recupera.',
    deleteConfirm: (handle: string) => `Scrie ${handle} ca să confirmi`,
    saved: 'Salvat.',
    failed: 'Nu a mers. Încearcă din nou.',
  },
  interview: {
    title: 'Ce asculți?',
    genresTitle: 'Alege genurile',
    artistsTitle: 'Alege cel puțin trei artiști',
    search: 'Caută un artist',
    noResults: 'Nu avem încă artistul acesta în catalog.',
    favouritesTitle: 'Pe care îi asculți cel mai des?',
    favouritesNote: 'Cel mult trei.',
    picked: (count: number) => (count === 1 ? 'Un artist ales' : `${artistCount(count)} aleși`),
    save: 'Vezi scorurile mele',
  },
  profile: {
    artists: 'Artiști preferați',
    noArtists: 'Niciun artist ales încă.',
    events: 'Evenimente la care a participat',
    noEvents: 'Niciun eveniment încă.',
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
