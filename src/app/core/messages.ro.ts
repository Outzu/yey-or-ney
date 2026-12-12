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
    groups: 'Grupuri',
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
    title: 'Contul tău',
    signInTitle: 'Intră în cont',
    signInNote: 'Scorurile vor fi calculate după muzica ta, nu după un fan demo.',
    google: 'Continuă cu Google',
    spotify: 'Continuă cu Spotify',
    local: 'Cont local de test',
    unavailable: 'Conturile nu sunt pornite pe acest server.',
    invite: 'Intră în cont și te ducem înapoi la invitația în grup.',
    errors: {
      anulat: 'Autentificarea a fost anulată sau a expirat. Încearcă din nou.',
      'alt-cont': 'Serviciul acesta este deja legat de alt cont.',
      esuat: 'Autentificarea nu a reușit. Încearcă din nou.',
      youtube: 'Nu am putut citi contul YouTube. Verifică dacă ai bifat permisiunea și încearcă din nou.',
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
  youtube: {
    connect: 'Conectează YouTube',
    note: 'Citim o singură dată, prin YouTube API Services, canalele la care ești abonat și clipurile apreciate, ca să bifăm artiștii. Tu confirmi lista, iar restul nu se salvează. Conectându-te, accepți',
    terms: 'Termenii YouTube',
    found: (count: number) =>
      count === 0
        ? 'Nu am găsit pe YouTube artiști din catalogul nostru. Alege-i manual mai jos.'
        : count === 1
          ? 'Am găsit pe YouTube un artist și l-am bifat. Verifică lista, apoi salvează.'
          : `Am găsit pe YouTube ${artistCount(count)} și i-am bifat. Scoate-i pe cei care nu ți se potrivesc, apoi salvează.`,
  },
  privacy: {
    title: 'Confidențialitate',
    sections: [
      {
        title: 'Ce păstrăm',
        text: 'Numele afișat, artiștii pe care îi alegi, setările profilului și identificatorul contului Google sau Spotify cu care intri. Datele stau în Firebase, iar baza de date este în Uniunea Europeană. Nu le vindem și nu le dăm rețelelor de publicitate.',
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
        title: 'Google Takeout și Spotify',
        text: 'Istoricul din Google Takeout este citit în browserul tău. La server ajung doar numele artiștilor și numărul de redări. Din Spotify folosim doar identitatea, nu și ce asculți.',
      },
      {
        title: 'Cookie-uri și hartă',
        text: 'Folosim doar cookie-uri necesare: sesiunea, limba, fanul demo și pașii conectării. Când deschizi harta, imaginile ei vin de la OpenStreetMap, care îți vede adresa IP.',
      },
      {
        title: 'Cum îți ștergi datele',
        text: 'Din „Contul tău” poți șterge definitiv contul și tot ce ține de el. Profilul rămâne privat până când îl publici. Pentru întrebări, scrie-ne pe GitHub, fără date personale, pentru că mesajele de acolo sunt publice.',
        links: [{ label: 'Scrie-ne pe GitHub', href: 'https://github.com/Outzu/yey-or-ney/issues' }],
      },
    ] as { title: string; text: string; links?: { label: string; href: string }[] }[],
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
  groups: {
    title: 'Grupuri',
    heading: 'Potrivire de grup',
    lead: 'Găsește evenimentele care îi plac toată gașca, nu doar ție.',
    signIn: 'Intră în cont ca să faci un grup sau să intri în unul cu cod',
    unavailable: 'Grupurile au nevoie de conturi, iar conturile nu sunt pornite pe acest server.',
    yours: 'Grupurile tale',
    none: 'Nu ești încă în niciun grup. Fă unul sau intră cu codul primit de la prieteni.',
    members: (count: number) =>
      count === 1 ? 'un membru' : `${count} ${plural.select(count) === 'few' ? '' : 'de '}membri`,
    owner: 'Creat de tine',
    create: 'Fă un grup',
    createName: 'Numele grupului',
    createPlaceholder: 'Gașca de vineri',
    createSubmit: 'Creează grupul',
    join: 'Intră cu un cod',
    joinLabel: 'Codul grupului',
    joinSubmit: 'Intră',
    demo: 'Prieteni demo',
    demoNote: 'Adaugă în grup cinci fani inventați, ca să vezi cum merge și de unul singur.',
    demoVisitor: 'Încearcă cu prietenii demo',
    demoName: 'Gașca demo',
    demoGroupNote: 'Tu ești fanul demo ales pe prima pagină, iar ceilalți fani demo sunt prietenii tăi. Nimic nu se salvează.',
    formulaTitle: 'Cum se calculează scorul grupului',
    formula: 'Scorul grupului = 60% media scorurilor individuale + 40% scorul celui mai puțin mulțumit. Așa, nimeni nu e nevoit să meargă la un eveniment care nu îi place.',
    invite: 'Invită prieteni',
    inviteNote: 'Trimite linkul sau codul. Oricine îl are poate intra în grup.',
    code: 'Cod',
    copyLink: 'Copiază linkul',
    copied: 'Linkul a fost copiat.',
    membersTitle: 'Membri',
    you: 'tu',
    demoTag: 'demo',
    noTaste: 'nu și-a ales încă artiștii',
    memberScore: (name: string, score: number) => `${name}: ${score}%`,
    leastSatisfied: (name: string, score: number) => `Cel mai puțin mulțumit: ${name}, ${score}%`,
    eventsTitle: 'Evenimente pentru grup',
    empty: 'Scorurile apar după ce cel puțin un membru își alege artiștii.',
    alone: 'Ești singur în grup. Invită prieteni sau pornește „Prieteni demo”.',
    leave: 'Ieși din grup',
    delete: 'Șterge grupul',
    deleteConfirm: 'Ștergi grupul pentru toți membrii? Nu se poate anula.',
    back: 'Toate grupurile',
    inviteTitle: (name: string) => `Ai fost invitat în „${name}”`,
    inviteBy: (owner: string, members: string) => `Grupul lui ${owner}, ${members}.`,
    joinGroup: 'Intră în grup',
    openGroup: 'Deschide grupul',
    alreadyMember: 'Ești deja în acest grup.',
    signInToJoin: 'Intră în cont ca să te alături',
    badCode: 'Nu există niciun grup cu acest cod. Verifică-l și încearcă din nou.',
    errors: {
      'not-found': 'Nu există niciun grup cu acest cod.',
      full: 'Grupul e plin: are deja 20 de membri.',
      'too-many': 'Ești deja în 20 de grupuri. Ieși din unul ca să intri în altul.',
    } as Record<string, string>,
    failed: 'Nu a mers. Încearcă din nou.',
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
