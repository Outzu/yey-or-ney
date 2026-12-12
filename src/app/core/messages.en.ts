import type { Genre } from '@/domain/types';
import type { Messages } from './messages.ro';

const genres: Record<Genre, string> = {
  manele: 'manele', pop: 'pop', rock: 'rock', indie: 'indie', metal: 'metal',
  hiphop: 'hip-hop', trap: 'trap', edm: 'EDM', techno: 'techno', house: 'house',
  dnb: 'drum and bass', jazz: 'jazz', soul: 'soul', folk: 'folk',
};

export const en: Messages = {
  nav: {
    home: 'Yey or Ney, home page',
    language: 'Language',
    explore: 'Explore',
    forYou: 'For you',
    events: 'Events',
    menu: 'Menu',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    skip: 'Skip to content',
    failed: 'We could not save your choice. Try again.',
    signIn: 'Sign in',
    account: (name) => `Your account, ${name}`,
  },
  genres,
  verdict: { go: 'Yey', maybe: 'Maybe', no: 'Ney' },
  forYou: {
    title: 'For you',
    question: 'or',
    heading: 'Events in Romania',
    headingMatch: 'that match you',
    lead: 'We know what you listen to and only show events worth your night and your money.',
    upcoming: 'Coming up soon',
    demoTitle: 'Try a demo fan',
    demoNote: 'The quickest way to see how it works. Switch between them and watch the events reorder.',
    goCount: (count, name) =>
      count === 0
        ? `No event is a clear Yey for ${name}.`
        : count === 1
          ? `One event is a Yey for ${name}.`
          : `${count} events are a Yey for ${name}.`,
    all: 'All',
    onlyGo: 'Yey only',
    filter: 'Filter',
    view: 'View',
    list: 'List',
    map: 'Map',
    empty: 'No event reaches 70% for this taste.',
    showAll: 'Show all events',
    noTaste: 'Choose a few artists you like and we will score events for you.',
    chooseArtists: 'Choose artists',
    mapLabel: 'Event map',
    mapNote: 'Positions are approximate.',
  },
  event: {
    match: (score) => `${score}% match`,
    fictional: 'Demo event',
    fictionalNote: 'This event, its venue and its artists are invented for demos.',
    from: 'Tickets from',
    matchLabel: 'match',
    plusFees: '+ fees',
    noPrice: 'Price on site',
    moreArtists: (count) => `+${count} more`,
    back: 'All events',
    addToCalendar: 'Add to calendar',
    officialSite: 'Official site',
    lineup: 'Artists',
    planTitle: 'Your schedule',
    planNote: 'The artists that suit you best, with no overlaps.',
    planEmpty: 'No artist here reaches 40% for you.',
    missed: 'You miss these because they overlap',
    clash: (artist) => `at the same time as ${artist}`,
    fullSchedule: 'Full schedule',
    inPlan: 'In your schedule',
    noTimes: 'Set times are not announced yet. Your schedule appears here once the organiser publishes them.',
    partial: (date) =>
      `Partial line-up, checked on ${date}. Prices and artists can change, so check the official site.`,
    notFound: 'We could not find that page.',
    poster: (title) => `${title} poster`,
  },
  search: {
    label: 'Search events',
    placeholder: 'Try “untold”, “techno” or “Cluj”…',
    submit: 'Search',
    title: 'Events',
    results: (count, query) =>
      count === 0
        ? `No events for “${query}”.`
        : count === 1
          ? `One event for “${query}”.`
          : `${count} events for “${query}”.`,
    byDate: 'All events, by date.',
  },
  footer: {
    tagline: 'Your music taste vs. every festival and concert in Romania: Yey or Ney?',
    discover: 'Discover',
    account: 'Account',
    taste: 'Music profile',
    project: 'Project',
    source: 'Source code on GitHub',
    licence: 'Open source, MIT licence.',
  },
  account: {
    title: 'Your account',
    signInTitle: 'Sign in',
    signInNote: 'Scores will follow your music instead of a demo fan.',
    google: 'Continue with Google',
    spotify: 'Continue with Spotify',
    local: 'Local test account',
    unavailable: 'Accounts are not enabled on this server.',
    errors: {
      anulat: 'Sign-in was cancelled or expired. Try again.',
      'alt-cont': 'That service is already linked to another account.',
      esuat: 'Sign-in did not work. Try again.',
      youtube: 'We could not read your YouTube account. Check that you ticked the permission and try again.',
    },
    music: 'Your music',
    noMusic: 'You have not chosen any artists yet.',
    editMusic: 'Change artists',
    takeout: 'Import YouTube Music history',
    takeoutNote: 'In Google Takeout, tick YouTube and YouTube Music and choose JSON as the history format. Upload watch-history.json here. The file stays on your device; we only send artist names and how often you played them.',
    takeoutFound: (count) =>
      count === 0
        ? 'No artist from your history is in our catalogue yet.'
        : count === 1
          ? 'We found one artist from the catalogue.'
          : `We found ${count} artists from the catalogue.`,
    takeoutBad: 'That file does not look like a JSON watch-history.json.',
    services: 'Linked accounts',
    link: (service) => `Link ${service}`,
    unlink: (service) => `Unlink ${service}`,
    lastLink: 'Link another service before you unlink this one.',
    spotifyNote: 'Spotify is only used to sign you in. We do not read what you listen to there.',
    privacy: 'Privacy',
    name: 'Display name',
    save: 'Save',
    isPublic: 'Public profile',
    isPublicNote: 'Anyone with the link can see your name and what you choose below.',
    showArtists: 'Show favourite artists',
    showEvents: 'Show events I went to',
    viewProfile: 'View public profile',
    signOut: 'Sign out',
    signOutNote: 'Signs you out on every device.',
    delete: 'Delete account',
    deleteNote: 'Your taste, profile and linked accounts are deleted for good. They cannot be recovered.',
    deleteConfirm: (handle) => `Type ${handle} to confirm`,
    saved: 'Saved.',
    failed: 'That did not work. Try again.',
  },
  youtube: {
    connect: 'Connect YouTube',
    note: 'We read your subscriptions and liked videos once, through YouTube API Services, to tick artists for you. You confirm the list and nothing else is saved. By connecting you accept the',
    terms: 'YouTube Terms',
    found: (count) =>
      count === 0
        ? 'We found no artists from our catalogue on YouTube. Choose them below.'
        : count === 1
          ? 'We found one artist on YouTube and ticked it. Check the list, then save.'
          : `We found ${count} artists on YouTube and ticked them. Remove any that do not fit, then save.`,
  },
  privacy: {
    title: 'Privacy',
    sections: [
      {
        title: 'What we keep',
        text: 'Your display name, the artists you choose, your profile settings and the identifier of the Google or Spotify account you sign in with. The data is in Firebase and the database is in the European Union. We do not sell it or give it to ad networks.',
      },
      {
        title: 'YouTube',
        text: 'The app uses YouTube API Services. If you connect your account, we read your subscriptions and liked videos once, to recognise artists from our catalogue. We only keep the artists you confirm in the questionnaire. Suggested artists stay in a cookie for up to ten minutes and access to your account is not saved. You can withdraw it at any time in your Google settings.',
        links: [
          { label: 'YouTube Terms', href: 'https://www.youtube.com/t/terms' },
          { label: 'Google Privacy Policy', href: 'http://www.google.com/policies/privacy' },
          { label: 'Withdraw access in your Google account', href: 'https://security.google.com/settings/security/permissions' },
        ],
      },
      {
        title: 'Google Takeout and Spotify',
        text: 'Your Google Takeout history is read in your browser. The server only gets artist names and play counts. From Spotify we only use your identity, not what you listen to.',
      },
      {
        title: 'Cookies and map',
        text: 'We only use necessary cookies: your session, language, demo fan and the steps of connecting an account. When you open the map, its images come from OpenStreetMap, which sees your IP address.',
      },
      {
        title: 'How to delete your data',
        text: 'In “Your account” you can permanently delete your account and everything in it. Your profile stays private until you publish it. For questions, write to us on GitHub without personal data, because messages there are public.',
        links: [{ label: 'Write to us on GitHub', href: 'https://github.com/Outzu/yey-or-ney/issues' }],
      },
    ],
  },
  interview: {
    title: 'What do you listen to?',
    step: (step, total) => `Step ${step} of ${total}`,
    lead: 'Tell us what you like and we work out which events are worth your night and your money. It takes a minute.',
    start: 'Choose artists',
    next: 'Continue',
    back: 'Back',
    later: 'Later',
    close: 'Close the questionnaire',
    genresTitle: 'Which genres do you listen to?',
    genresNote: 'We show artists from these genres first. You can skip this step.',
    artistsTitle: 'Choose at least three artists',
    search: 'Search for an artist',
    noResults: 'We do not have that artist in the catalogue yet.',
    favouritesTitle: 'Who do you listen to most?',
    favouritesNote: 'Choose up to three. They count the most in your score.',
    picked: (count) => (count === 1 ? 'One artist chosen' : `${count} artists chosen`),
    save: 'See my scores',
  },
  profile: {
    artists: 'Favourite artists',
    noArtists: 'No artists chosen yet.',
    events: 'Events attended',
    noEvents: 'No events yet.',
  },
  reason: {
    frequent: (artist) => `You often listen to ${artist}`,
    listed: (artist) => `${artist} is one of your artists`,
    similar: (artist, to) => `${artist} is similar to ${to}, who you listen to`,
    genre: (genre) => `You often listen to ${genres[genre]}`,
    none: 'Far from what you usually listen to',
  },
};
