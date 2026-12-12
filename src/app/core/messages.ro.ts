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
    explore: 'Explorează',
    forYou: 'Pentru tine',
    events: 'Evenimente',
    menu: 'Meniu',
    openMenu: 'Deschide meniul',
    closeMenu: 'Închide meniul',
    skip: 'Sari la conținut',
    failed: 'Nu am putut salva alegerea. Încearcă din nou.',
    signIn: 'Intră în cont',
    account: (name: string) => `Contul tău, ${name}`,
  },
  genres,
  verdict: { go: 'Yey', maybe: 'Maybe', no: 'Ney' },
  forYou: {
    title: 'Pentru tine',
    question: 'sau',
    heading: 'Evenimente din România',
    headingMatch: 'care ți se potrivesc',
    lead: 'Știm ce muzică asculți și îți arătăm doar evenimentele care merită seara și banii.',
    upcoming: 'Urmează în curând',
    demoTitle: 'Încearcă un fan demo',
    demoNote: 'Cel mai rapid mod de a vedea cum merge. Schimbă între ei și vezi cum se reordonează evenimentele.',
    goCount: (count: number, name: string) =>
      count === 0
        ? `Niciun eveniment nu e un Yey clar pentru ${name}.`
        : count === 1
          ? `Un eveniment e Yey pentru ${name}.`
          : `${count} ${plural.select(count) === 'few' ? '' : 'de '}evenimente sunt Yey pentru ${name}.`,
    all: 'Toate',
    onlyGo: 'Doar Yey',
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
    from: 'Bilete de la',
    matchLabel: 'potrivire',
    plusFees: '+ taxe',
    noPrice: 'Preț pe site',
    moreArtists: (count: number) => `+${count} în plus`,
    back: 'Toate evenimentele',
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
  search: {
    label: 'Caută evenimente',
    placeholder: 'Încearcă „untold”, „techno” sau „Cluj”…',
    submit: 'Caută',
    title: 'Evenimente',
    results: (count: number, query: string) =>
      count === 0
        ? `Niciun eveniment pentru „${query}”.`
        : count === 1
          ? `Un eveniment pentru „${query}”.`
          : `${count} ${plural.select(count) === 'few' ? '' : 'de '}evenimente pentru „${query}”.`,
    byDate: 'Toate evenimentele, în ordinea datei.',
  },
  footer: {
    tagline: 'Gusturile tale muzicale vs. fiecare festival și concert din România: Yey sau Ney?',
    discover: 'Descoperă',
    account: 'Cont',
    taste: 'Profil muzical',
    project: 'Proiect',
    source: 'Cod sursă pe GitHub',
    licence: 'Open source, licență MIT.',
  },
  account: {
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
      'youtube-music': 'Nu am putut citi contul YouTube. Verifică dacă ai bifat permisiunea și încearcă din nou.',
      'spotify-music': 'Nu am putut citi contul Spotify. Cât timp aplicația e un prototip, Spotify acceptă doar conturile adăugate de noi pe lista de testeri.',
    } as Record<string, string>,
    music: 'Muzica ta',
    noMusic: 'Nu ai ales încă niciun artist.',
    editMusic: 'Schimbă artiștii',
    takeout: 'Importă istoricul YouTube Music',
    takeoutNote: 'În Google Takeout bifează YouTube și YouTube Music, iar la istoric alege formatul JSON. Încarcă aici watch-history.json. Fișierul rămâne pe dispozitivul tău; trimitem doar numele artiștilor și de câte ori i-ai ascultat.',
    takeoutFound: (count: number) =>
      count === 0
        ? 'Niciun artist din istoric nu e încă în catalogul nostru.'
        : count === 1
          ? 'Am găsit un artist din catalog.'
          : `Am găsit ${artistCount(count)} din catalog.`,
    takeoutBad: 'Fișierul nu pare să fie watch-history.json în format JSON.',
    unlink: (service: string) => `Deconectează ${service}`,
    lastLink: 'Conectează alt serviciu înainte să îl deconectezi pe acesta.',
    privacy: 'Confidențialitate',
    name: 'Nume afișat',
    save: 'Salvează',
    isPublic: 'Profil public',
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
  musicSources: {
    connect: (service: string) => `Conectează ${service}`,
    reads: {
      spotify: 'Artiștii tăi de top din ultima lună, ultimele șase luni și ultimul an.',
      youtube: 'Canalele la care ești abonat și clipurile apreciate.',
    },
    done: 'Conectat',
    note: 'Citim o singură dată și bifăm artiștii pentru tine. Tu confirmi lista, iar restul nu se salvează.',
    youtubeNote: 'YouTube este citit prin YouTube API Services; conectându-l, accepți',
    terms: 'Termenii YouTube',
    found: (count: number) =>
      count === 0
        ? 'Nu am găsit în contul tău artiști din catalogul nostru. Alege-i manual mai jos.'
        : count === 1
          ? 'Am găsit un artist și l-am bifat. Verifică lista, apoi salvează.'
          : `Am găsit ${artistCount(count)} și i-am bifat. Scoate-i pe cei care nu ți se potrivesc, apoi salvează.`,
  },
  privacy: {
    title: 'Confidențialitate',
    sections: [
      {
        title: 'Ce păstrăm',
        text: 'Numele afișat, orașul și fotografia dacă le adaugi, artiștii pe care îi alegi, setările profilului și identificatorul contului Google sau Spotify cu care intri. Datele stau în Firebase, iar baza de date este în Uniunea Europeană. Nu le vindem și nu le dăm rețelelor de publicitate.',
      },
      {
        title: 'Bilete',
        text: 'La o comandă păstrăm numele, e-mailul, telefonul dacă îl dai, biletele și acordurile. Dacă plătești cu cardul, datele cardului ajung direct la Stripe, nu la noi. Datele de contact ale comenzilor neplătite se șterg la expirare, iar cele ale comenzilor plătite când îți ștergi contul.',
        links: [{ label: 'Politica de confidențialitate Stripe', href: 'https://stripe.com/privacy' }],
      },
      {
        title: 'YouTube',
        text: 'Aplicația folosește YouTube API Services. Dacă îți conectezi contul, citim o singură dată abonamentele și clipurile apreciate, ca să recunoaștem artiștii din catalogul nostru. Păstrăm doar artiștii pe care îi confirmi în chestionar. Artiștii propuși stau cel mult zece minute într-un cookie, iar accesul la contul tău nu se salvează. Îl poți retrage oricând din setările Google.',
        links: [
          { label: 'Termenii YouTube', href: 'https://www.youtube.com/t/terms' },
          { label: 'Politica de confidențialitate Google', href: 'http://www.google.com/policies/privacy' },
          { label: 'Retrage accesul din contul Google', href: 'https://security.google.com/settings/security/permissions' },
        ],
      },
      {
        title: 'Spotify',
        text: 'Când intri cu Spotify folosim doar identitatea. Dacă apeși „Conectează Spotify”, citim o singură dată topul artiștilor tăi, îi bifăm în chestionar și păstrăm doar ce confirmi. Artiștii propuși stau cel mult zece minute într-un cookie, iar accesul la contul tău nu se salvează.',
        links: [{ label: 'Retrage accesul din contul Spotify', href: 'https://www.spotify.com/account/apps/' }],
      },
      {
        title: 'Google Takeout',
        text: 'Istoricul din Google Takeout este citit în browserul tău. La server ajung doar numele artiștilor și numărul de redări.',
      },
      {
        title: 'Cookie-uri și hartă',
        text: 'Folosim doar cookie-uri necesare: sesiunea, limba, fanul demo și pașii conectării. Când deschizi harta, imaginile ei vin de la OpenStreetMap, care îți vede adresa IP.',
      },
      {
        title: 'Cum îți ștergi datele',
        text: 'Din „Setări” poți șterge definitiv contul și tot ce ține de el. Profilul rămâne privat până când îl publici. Pentru întrebări, scrie-ne pe GitHub, fără date personale, pentru că mesajele de acolo sunt publice.',
        links: [{ label: 'Scrie-ne pe GitHub', href: 'https://github.com/Outzu/yey-or-ney/issues' }],
      },
    ] as { title: string; text: string; links?: { label: string; href: string }[] }[],
  },
  interview: {
    title: 'Ce asculți?',
    step: (step: number, total: number) => `Pasul ${step} din ${total}`,
    lead: 'Spune-ne ce îți place și calculăm pe loc ce evenimente merită seara și banii tăi. Durează un minut.',
    start: 'Aleg artiștii',
    next: 'Continuă',
    back: 'Înapoi',
    later: 'Mai târziu',
    close: 'Închide chestionarul',
    genresTitle: 'Ce genuri asculți?',
    genresNote: 'Îți arătăm întâi artiștii din genurile alese. Poți sări peste pasul acesta.',
    artistsTitle: 'Alege cel puțin trei artiști',
    search: 'Caută un artist',
    noResults: 'Nu avem încă artistul acesta în catalog.',
    favouritesTitle: 'Pe care îi asculți cel mai des?',
    favouritesNote: 'Alege cel mult trei. Contează cel mai mult în scor.',
    picked: (count: number) => (count === 1 ? 'Un artist ales' : `${artistCount(count)} aleși`),
    save: 'Vezi scorurile mele',
  },
  profile: {
    mine: 'Profilul tău',
    kicker: 'Profil de fan',
    since: (date: string) => `pe Yey or Ney din ${date}`,
    public: 'Public',
    private: 'Privat',
    changePhoto: 'Schimbă fotografia de profil',
    photoFailed: 'Nu am putut salva fotografia. Încearcă o imagine JPG sau PNG.',
    editMusic: 'Schimbă artiștii',
    settings: 'Setări',
    link: 'Linkul profilului',
    copy: 'Copiază linkul',
    copied: 'Copiat',
    privateNote: 'Doar tu îți vezi profilul.',
    makePublic: 'Fă-l public din setări',
    artists: 'Artiști de top',
    noArtists: 'Niciun artist ales încă.',
    more: (count: number) => `Vezi toți cei ${artistCount(count)}`,
    less: 'Vezi mai puțini',
    genres: 'Genuri',
    events: 'Evenimente la care a participat',
    noEvents: 'Niciun eveniment încă.',
    matches: 'Ți se potrivesc',
    noMatches: 'Alege câțiva artiști și îți arătăm evenimentele potrivite.',
    findEvents: 'Caută evenimente',
    statEvents: 'Evenimente',
    statArtists: 'Artiști',
    statGenre: 'Genul principal',
  },
  settings: {
    title: 'Setări',
    back: 'Înapoi la profil',
    profile: 'Profil',
    city: 'Oraș',
    noCity: 'Nu îl afișa',
    photoNote: 'Fotografia se schimbă din profil, cu butonul verde de lângă ea.',
    removePhoto: 'Șterge fotografia',
    signIn: 'Autentificare',
    signInNote: 'Conturile cu care poți intra în aplicație.',
    add: (service: string) => `Adaugă ${service}`,
    notes: {
      isPublic: 'Oricine are linkul îți vede numele, fotografia, orașul și ce alegi mai jos.',
      showArtists: 'Artiștii și genurile tale, vizibile celorlalți.',
      showEvents: 'Evenimentele confirmate cu bilet, vizibile celorlalți.',
    },
  },
  tickets: { buy: 'Cumpără bilete', mine: 'Biletele mele', sales: 'Vânzări organizator' },
  photoCredits: {
    title: 'Credite foto',
    note: 'Fotografiile artiștilor vin din Wikimedia Commons, sub licențe libere. Le-am micșorat și decupat.',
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
